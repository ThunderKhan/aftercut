-- Review draft only. Not installed/applied, not an activation instruction.
-- Qualify an isolated Supabase target before any application of this draft.
begin;

create schema aftercut_profile_internal;
revoke all on schema aftercut_profile_internal from public, anon, authenticated, service_role;

create table public.aftercut_profiles (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  first_name text not null check (
    char_length(first_name) between 1 and 80 and first_name = btrim(first_name)
    and first_name !~ '[[:cntrl:]]'
  ),
  last_name text not null check (
    char_length(last_name) between 1 and 80 and last_name = btrim(last_name)
    and last_name !~ '[[:cntrl:]]'
  ),
  revision uuid not null default gen_random_uuid(),
  expected_revision uuid check (expected_revision is null)
);

alter table public.aftercut_profiles enable row level security;
alter table public.aftercut_profiles force row level security;
revoke all on public.aftercut_profiles from public, anon, authenticated, service_role;
grant select (owner_id, first_name, last_name, revision) on public.aftercut_profiles to authenticated;
grant insert (first_name, last_name) on public.aftercut_profiles to authenticated;
grant update (first_name, last_name, expected_revision) on public.aftercut_profiles to authenticated;

create policy aftercut_profile_owner_guard on public.aftercut_profiles
  as restrictive for all to anon, authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'aal') = 'aal2'
    and (select auth.jwt()->>'is_anonymous') = 'false')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'aal') = 'aal2'
    and (select auth.jwt()->>'is_anonymous') = 'false');
create policy aftercut_profile_select on public.aftercut_profiles
  for select to authenticated using (true);
create policy aftercut_profile_insert on public.aftercut_profiles
  for insert to authenticated with check (true);
create policy aftercut_profile_update on public.aftercut_profiles
  for update to authenticated using (true) with check (true);

create function aftercut_profile_internal.compare_revision()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.expected_revision is null or new.expected_revision <> old.revision then
    raise exception using errcode = 'PT409', message = 'Profile revision changed.';
  end if;
  new.expected_revision := null;
  new.revision := pg_catalog.gen_random_uuid();
  return new;
end;
$$;
revoke all on function aftercut_profile_internal.compare_revision() from public, anon, authenticated, service_role;
create trigger aftercut_profile_compare_revision
before update on public.aftercut_profiles
for each row execute function aftercut_profile_internal.compare_revision();

commit;
