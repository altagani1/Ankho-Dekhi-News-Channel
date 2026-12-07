-- Ankho Dekhi: Supabase schema + Row Level Security. Run in Supabase SQL Editor (or `supabase db push`).
-- Content tables keep the record as jsonb in `data` (same shape the admin UI already uses), so the UI needs no remapping.

create table public.profiles(
  id uuid primary key references auth.users on delete cascade,
  display_name text, role text not null default 'REPORTER' check(role in('SUPER_ADMIN','EDITOR','REPORTER')),
  active boolean not null default true, created_at timestamptz not null default now());

create function public.app_role() returns text language sql stable security definer set search_path=public as
$$ select role from public.profiles where id=auth.uid() and active $$;

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into public.profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'name',new.email)); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.team_members(id text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table public.series(id text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table public.videos(id text primary key, data jsonb not null, created_by uuid default auth.uid(), updated_at timestamptz not null default now());
create table public.categories(name text primary key);
create table public.audit_logs(id bigint generated always as identity primary key, actor_id uuid default auth.uid(), action text not null, entity_type text, entity_id text, at timestamptz not null default now(), metadata jsonb);

create function public.touch() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create trigger t1 before update on public.team_members for each row execute function public.touch();
create trigger t2 before update on public.series for each row execute function public.touch();
create trigger t3 before update on public.videos for each row execute function public.touch();

-- audit every insert/update/delete on content
create function public.audit() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into audit_logs(action,entity_type,entity_id) values(tg_op,tg_table_name,coalesce(new.id,old.id)); return coalesce(new,old); end $$;
create trigger a1 after insert or update or delete on public.team_members for each row execute function public.audit();
create trigger a2 after insert or update or delete on public.series for each row execute function public.audit();
create trigger a3 after insert or update or delete on public.videos for each row execute function public.audit();

alter table public.profiles enable row level security; alter table public.team_members enable row level security;
alter table public.series enable row level security; alter table public.videos enable row level security;
alter table public.categories enable row level security; alter table public.audit_logs enable row level security;

-- profiles: read own, Super Admin reads/updates all (role changes are Super Admin only)
create policy p_self on public.profiles for select using(id=auth.uid());
create policy p_sa_read on public.profiles for select using(public.app_role()='SUPER_ADMIN');
create policy p_sa_upd on public.profiles for update using(public.app_role()='SUPER_ADMIN');

-- team: public sees active members; Super Admin manages
create policy tm_pub on public.team_members for select using(data->>'active'='true');
create policy tm_sa on public.team_members for all using(public.app_role()='SUPER_ADMIN') with check(public.app_role()='SUPER_ADMIN');

-- series & categories: public sees published/all; Editor + Super Admin write
create policy s_pub on public.series for select using(data->>'status'='published');
create policy s_staff on public.series for select using(public.app_role() is not null);
create policy s_write on public.series for all using(public.app_role() in('SUPER_ADMIN','EDITOR')) with check(public.app_role() in('SUPER_ADMIN','EDITOR'));
create policy c_pub on public.categories for select using(true);
create policy c_write on public.categories for all using(public.app_role() in('SUPER_ADMIN','EDITOR')) with check(public.app_role() in('SUPER_ADMIN','EDITOR'));

-- videos: public sees published; staff see all; Reporters may only create/edit THEIR OWN DRAFTS
create policy v_pub on public.videos for select using(data->>'status'='published');
create policy v_staff on public.videos for select using(public.app_role() in('SUPER_ADMIN','EDITOR') or (public.app_role()='REPORTER' and created_by=auth.uid()));
create policy v_ed on public.videos for all using(public.app_role() in('SUPER_ADMIN','EDITOR')) with check(public.app_role() in('SUPER_ADMIN','EDITOR'));
create policy v_rep_ins on public.videos for insert with check(public.app_role()='REPORTER' and data->>'status'='draft' and created_by=auth.uid());
create policy v_rep_upd on public.videos for update using(public.app_role()='REPORTER' and created_by=auth.uid() and data->>'status'='draft') with check(data->>'status'='draft' and created_by=auth.uid());

create policy al_sa on public.audit_logs for select using(public.app_role()='SUPER_ADMIN');

-- storage: public read, signed-in staff upload (images only, 5 MB)
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('media','media',true,5242880,array['image/jpeg','image/png','image/webp']) on conflict do nothing;
create policy m_read on storage.objects for select using(bucket_id='media');
create policy m_ins on storage.objects for insert with check(bucket_id='media' and public.app_role() is not null);
create policy m_del on storage.objects for delete using(bucket_id='media' and public.app_role() in('SUPER_ADMIN','EDITOR'));

insert into public.categories(name) values('Breaking News'),('Political News'),('Ground Report'),('Exclusive Interview'),('Special Investigation'),('Bihar News'),('Seemanchal News'),('National News'),('International News'),('Entertainment'),('Ankho Dekhi Special') on conflict do nothing;

-- AFTER creating your own user in Authentication > Users, make yourself Super Admin:
--   update public.profiles set role='SUPER_ADMIN' where id=(select id from auth.users where email='YOUR_EMAIL');
