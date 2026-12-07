alter table public.news_articles
  add column search_vector tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(data->>'title','') || ' ' ||
      coalesce(data->>'excerpt','') || ' ' ||
      coalesce(data->>'body','') || ' ' ||
      coalesce(data->>'category','') || ' ' ||
      coalesce(data->>'tags','')
    )
  ) stored;

alter table public.videos
  add column search_vector tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(data->>'title','') || ' ' ||
      coalesce(data->>'description','') || ' ' ||
      coalesce(data->>'category','') || ' ' ||
      coalesce(data->>'tags','')
    )
  ) stored;

create index news_articles_search_vector_idx
  on public.news_articles using gin(search_vector);
create index videos_search_vector_idx
  on public.videos using gin(search_vector);

alter table public.profiles add column email text;

update public.profiles p
set email=u.email
from auth.users u
where p.id=u.id and p.email is distinct from u.email;

create unique index profiles_email_unique_idx
  on public.profiles(lower(email))
  where email is not null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public as
$$
begin
  insert into public.profiles(id,email,display_name)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'name',new.email))
  on conflict(id) do update
    set email=excluded.email,
        display_name=coalesce(nullif(profiles.display_name,''),excluded.display_name);
  return new;
end
$$;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.search_public_content(
  search_query text,
  result_kind text default 'all',
  max_results integer default 60
)
returns table(
  kind text,
  id text,
  title text,
  summary text,
  image text,
  url text,
  category text,
  published_at timestamptz,
  rank real
)
language sql stable set search_path=public
as $$
  with q as (
    select websearch_to_tsquery('simple',coalesce(search_query,'')) as tsq
  ),
  matches as (
    select
      'news'::text as kind,
      n.id,
      coalesce(n.data->>'title','') as title,
      coalesce(n.data->>'excerpt','') as summary,
      coalesce(n.data->>'heroImage','') as image,
      'article.html?s=' || coalesce(n.data->>'slug','') as url,
      coalesce(n.data->>'category','') as category,
      coalesce(nullif(n.data->>'publishedAt','')::timestamptz,n.updated_at) as published_at,
      ts_rank_cd(n.search_vector,q.tsq) as rank
    from public.news_articles n cross join q
    where result_kind in('all','news')
      and n.search_vector @@ q.tsq
      and coalesce(n.data->>'status','')='published'
      and coalesce(nullif(n.data->>'publishedAt','')::timestamptz,'-infinity'::timestamptz)<=now()

    union all

    select
      'video'::text as kind,
      v.id,
      coalesce(v.data->>'title','') as title,
      coalesce(v.data->>'description','') as summary,
      coalesce(v.data->>'thumbnailUrl','https://i.ytimg.com/vi/' || coalesce(v.data->>'youtubeVideoId','') || '/hqdefault.jpg') as image,
      'watch.html?v=' || v.id as url,
      coalesce(v.data->>'category','') as category,
      coalesce(nullif(v.data->>'publishedAt','')::timestamptz,v.updated_at) as published_at,
      ts_rank_cd(v.search_vector,q.tsq) as rank
    from public.videos v cross join q
    where result_kind in('all','videos')
      and v.search_vector @@ q.tsq
      and coalesce(v.data->>'status','')='published'
      and coalesce(nullif(v.data->>'publishedAt','')::timestamptz,'-infinity'::timestamptz)<=now()
  )
  select kind,id,title,summary,image,url,category,published_at,rank
  from matches
  order by rank desc,published_at desc
  limit greatest(1,least(coalesce(max_results,60),100))
$$;

grant execute on function public.search_public_content(text,text,integer) to anon,authenticated;
