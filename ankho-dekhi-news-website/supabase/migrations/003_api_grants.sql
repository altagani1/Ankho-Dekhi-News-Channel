-- Grant API roles only the SQL privileges required by the existing RLS policies.
grant usage on schema public to anon, authenticated;

grant select on public.categories, public.team_members, public.series,
  public.videos, public.news_articles to anon, authenticated;

grant insert, update, delete on public.categories, public.team_members,
  public.series, public.videos, public.news_articles to authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.audit_logs to authenticated;
