-- Who may release a new version, and which version is released
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;
create policy "am I the administrator" on public.admins for select to authenticated using (user_id = (select auth.uid()));
create table if not exists public.release (id int primary key check (id = 1), v int not null check (v between 1 and 99999), at timestamptz not null default now());
alter table public.release enable row level security;
revoke all on public.release from anon, authenticated;
grant select on public.release to anon, authenticated;
grant update (v) on public.release to authenticated;
create policy "everybody may read it" on public.release for select to anon, authenticated using (true);
create policy "only the administrator changes it" on public.release for update to authenticated using (exists (select 1 from public.admins where user_id = (select auth.uid()))) with check (exists (select 1 from public.admins where user_id = (select auth.uid())));
insert into public.release (id, v) values (1, 38) on conflict (id) do nothing;
-- The first administrator is the owner, who is the only user on the day this runs
insert into public.admins select id from auth.users where (select count(*) from auth.users) = 1 on conflict do nothing;
