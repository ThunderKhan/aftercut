-- Standalone fixture for fresh local Postgres/PGlite only. Never use a hosted connection.
create schema auth;
create schema storage;
create role anon;
create role authenticated;
create role service_role bypassrls;
create table auth.users (id uuid primary key);
create table storage.objects (bucket_id text not null, name text not null);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
create policy deliberately_broad_fixture on storage.objects for all to public using (true) with check (true);
insert into auth.users values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
insert into storage.objects values ('aftercut-private-avatars', 'synthetic.png'), ('different-bucket', 'ordinary.txt');

-- The local runner executes PRIVATE-AVATAR.review.sql here and then resumes.
-- APPLY_REVIEW_SQL

set role authenticated;
do $$
begin
  if (select count(*) from storage.objects where bucket_id = 'aftercut-private-avatars') != 0
     or (select count(*) from storage.objects where bucket_id = 'different-bucket') != 1 then
    raise exception 'Private bucket data leaked or other bucket behavior drifted';
  end if;
  begin
    insert into storage.objects values ('aftercut-private-avatars', 'other-synthetic.png');
    raise exception 'Normal user inserted a private avatar object';
  exception when insufficient_privilege then null;
  end;
  if has_table_privilege(current_user, 'public.aftercut_avatar_slots', 'SELECT')
     or has_function_privilege(current_user, 'public.aftercut_avatar_reserve(uuid,uuid,uuid,uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.aftercut_avatar_commit(uuid,uuid,uuid,uuid,uuid)', 'EXECUTE') then
    raise exception 'Non-gateway role has account journal access';
  end if;
end;
$$;
reset role;

set role service_role;
do $$
declare
  a uuid := '00000000-0000-4000-8000-000000000001';
  b uuid := '00000000-0000-4000-8000-000000000002';
  actor_session uuid := '00000000-0000-4000-8000-000000000003';
  other_session uuid := '00000000-0000-4000-8000-000000000004';
  first_object uuid := '00000000-0000-4000-8000-000000000005';
  next_object uuid := '00000000-0000-4000-8000-000000000006';
  first_rev uuid := '00000000-0000-4000-8000-000000000007';
  next_rev uuid := '00000000-0000-4000-8000-000000000008';
  tombstone uuid := '00000000-0000-4000-8000-000000000009';
  abandoned_candidate uuid := '00000000-0000-4000-8000-000000000010';
begin
  if not public.aftercut_avatar_reserve(a, actor_session, null, first_object)
     or public.aftercut_avatar_reserve(a, actor_session, null, next_object)
     or public.aftercut_avatar_commit(a, other_session, null, first_object, first_rev)
     or public.aftercut_avatar_commit(b, actor_session, null, first_object, first_rev)
     or not public.aftercut_avatar_commit(a, actor_session, null, first_object, first_rev) then
    raise exception 'Initial reservation, owner or session guard failed';
  end if;
  if not public.aftercut_avatar_reserve(a, actor_session, first_rev, next_object)
     or public.aftercut_avatar_revoke(a, first_rev, tombstone)
     or public.aftercut_avatar_ack_cleanup(a, first_object) then
    raise exception 'An unresolved upload permitted revocation or active cleanup';
  end if;
  if not public.aftercut_avatar_commit(a, actor_session, first_rev, next_object, next_rev)
     or public.aftercut_avatar_ack_cleanup(b, first_object)
     or public.aftercut_avatar_ack_cleanup(a, next_object)
     or not public.aftercut_avatar_ack_cleanup(a, first_object) then
    raise exception 'Compare-and-set or exact retired-object cleanup failed';
  end if;
  if public.aftercut_avatar_revoke(a, first_rev, tombstone)
     or not public.aftercut_avatar_revoke(a, next_rev, tombstone) then
    raise exception 'Stale revision or revocation ordering failed';
  end if;
  if not exists (select from public.aftercut_avatar_slots where owner_id = a and active_id is null
        and retired_id = next_object and revision = tombstone)
     or exists (select from public.aftercut_avatar_slots where owner_id = b) then
    raise exception 'Tombstone did not revoke visibility or affected a second owner';
  end if;
  if not public.aftercut_avatar_ack_cleanup(a, next_object)
     or public.aftercut_avatar_reserve(a, actor_session, null, first_object)
     or not public.aftercut_avatar_reserve(a, actor_session, tombstone, abandoned_candidate)
     or public.aftercut_avatar_abandon(a, other_session, abandoned_candidate)
     or not public.aftercut_avatar_abandon(a, actor_session, abandoned_candidate)
     or not public.aftercut_avatar_ack_cleanup(a, abandoned_candidate) then
    raise exception 'Cleanup or abandoned candidate policy failed';
  end if;
end;
$$;
reset role;
