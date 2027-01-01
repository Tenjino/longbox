-- Boxdive: everything one person owns, readable and writable only by that person
create table if not exists public.things (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('item','photo','kv')),
  id text not null check (length(id) between 1 and 200),
  data jsonb check (octet_length(data::text) < 3000000),
  gone boolean not null default false,
  at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id)
);
create index if not exists things_at on public.things (user_id, at);
alter table public.things enable row level security;
revoke all on public.things from anon;
grant select, insert, update, delete on public.things to authenticated;
drop policy if exists "only my own things" on public.things;
create policy "only my own things" on public.things for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create or replace function public.stamp() returns trigger language plpgsql set search_path = '' as $$ begin new.at := clock_timestamp(); return new; end $$;
drop trigger if exists stamp on public.things;
create trigger stamp before insert or update on public.things for each row execute function public.stamp();
-- photos: a private folder for each person
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('photos', 'photos', false, 5242880, array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
drop policy if exists "only my own photos" on storage.objects;
create policy "only my own photos" on storage.objects for all to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- a person can delete their own account, and a robot can keep the project awake
create or replace function public.delete_me() returns void language sql security definer set search_path = '' as $$ delete from auth.users where id = auth.uid() $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
create or replace function public.awake() returns int language sql set search_path = '' as $$ select 1 $$;
grant execute on function public.awake() to anon;
select 'ready' as boxdive, (select count(*) from pg_policies where policyname like 'only my own%') as locks;
