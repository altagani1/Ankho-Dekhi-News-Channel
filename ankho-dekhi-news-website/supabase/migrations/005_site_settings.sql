create table public.site_settings(
  key text primary key,
  value jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

create policy site_settings_public_read on public.site_settings
  for select using(true);
create policy site_settings_staff_write on public.site_settings
  for all using(public.app_role() in('SUPER_ADMIN','EDITOR'))
  with check(public.app_role() in('SUPER_ADMIN','EDITOR'));

grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;

insert into public.site_settings(key,value) values(
  'social_links',
  '[
    {"platform":"Facebook","url":"https://www.facebook.com/AnkhoDekh02"},
    {"platform":"YouTube","url":"https://youtube.com/@ankhodekhi"},
    {"platform":"X","url":"https://x.com/AnkhoDekhi"}
  ]'::jsonb
)
on conflict(key) do nothing;
