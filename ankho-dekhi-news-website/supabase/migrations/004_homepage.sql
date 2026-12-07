create table public.homepage_slides(
  id text primary key,
  title text not null,
  link text not null,
  image text not null,
  news_id text references public.news_articles(id) on delete set null,
  position integer not null default 0,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.homepage_sections(
  key text primary key,
  visible boolean not null default true,
  position integer not null default 0
);

alter table public.homepage_slides enable row level security;
alter table public.homepage_sections enable row level security;

create policy homepage_slides_public_read on public.homepage_slides
  for select using(enabled);
create policy homepage_slides_staff_read on public.homepage_slides
  for select using(public.app_role() in('SUPER_ADMIN','EDITOR'));
create policy homepage_slides_staff_write on public.homepage_slides
  for all using(public.app_role() in('SUPER_ADMIN','EDITOR'))
  with check(public.app_role() in('SUPER_ADMIN','EDITOR'));

create policy homepage_sections_public_read on public.homepage_sections
  for select using(visible);
create policy homepage_sections_staff_read on public.homepage_sections
  for select using(public.app_role() in('SUPER_ADMIN','EDITOR'));
create policy homepage_sections_staff_write on public.homepage_sections
  for all using(public.app_role() in('SUPER_ADMIN','EDITOR'))
  with check(public.app_role() in('SUPER_ADMIN','EDITOR'));

grant select on public.homepage_slides, public.homepage_sections to anon, authenticated;
grant insert, update, delete on public.homepage_slides, public.homepage_sections to authenticated;

insert into public.homepage_sections(key,visible,position) values
  ('ticker',true,1),
  ('slider',true,2),
  ('headlines',true,3),
  ('latest',true,4),
  ('videos',true,5),
  ('categories',true,6),
  ('team',true,7)
on conflict(key) do nothing;

insert into public.team_members(id,data)
values(
  'team-owner-quosar-alam',
  jsonb_build_object(
    'id','team-owner-quosar-alam',
    'name','Er. Quosar Alam',
    'role','Founder / Owner — Ankho Dekhi',
    'bio','',
    'photo','assets/channel-portrait.jpg',
    'position',0,
    'is_owner',true,
    'active',true
  )
)
on conflict(id) do nothing;
