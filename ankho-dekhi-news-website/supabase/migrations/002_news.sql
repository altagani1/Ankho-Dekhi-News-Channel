-- News CMS. Run after 001_init.sql.
create table public.news_articles(id text primary key, data jsonb not null, created_by uuid default auth.uid(), updated_at timestamptz not null default now());
create trigger t4 before update on public.news_articles for each row execute function public.touch();
create trigger a4 after insert or update or delete on public.news_articles for each row execute function public.audit();
alter table public.news_articles enable row level security;
create policy n_pub on public.news_articles for select using(data->>'status'='published' and (coalesce(data->>'publishedAt','')='' or (data->>'publishedAt')::timestamptz<=now()));
create policy n_staff on public.news_articles for select using(public.app_role() in('SUPER_ADMIN','EDITOR') or (public.app_role()='REPORTER' and created_by=auth.uid()));
create policy n_ed on public.news_articles for all using(public.app_role() in('SUPER_ADMIN','EDITOR')) with check(public.app_role() in('SUPER_ADMIN','EDITOR'));
create policy n_rep_ins on public.news_articles for insert with check(public.app_role()='REPORTER' and created_by=auth.uid() and data->>'status' in('draft','submitted'));
create policy n_rep_upd on public.news_articles for update using(public.app_role()='REPORTER' and created_by=auth.uid() and data->>'status' in('draft','submitted','rejected')) with check(created_by=auth.uid() and data->>'status' in('draft','submitted'));
