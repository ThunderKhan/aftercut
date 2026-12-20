-- REVIEW ONLY. Not a migration or an instruction to modify any hosted project.
-- Run the isolated proof before consideration. Provision an empty private
-- aftercut-private-avatars bucket separately through the Storage API.
begin;

-- Block ordinary API roles even when another permissive objects policy exists.
-- Trusted gateway remains separate; don't add browser upload or read policies.
create policy aftercut_avatar_never_public
  on storage.objects as restrictive for all to public
  using (bucket_id <> 'aftercut-private-avatars')
  with check (bucket_id <> 'aftercut-private-avatars');

create table public.aftercut_avatar_slots (
  owner_id uuid primary key references auth.users(id) on delete restrict,
  revision uuid,
  active_id uuid,
  pending_id uuid,
  pending_session uuid,
  retired_id uuid,
  check ((pending_id is null) = (pending_session is null)),
  check (active_id is null or revision is not null),
  check (pending_id is null or pending_id is distinct from active_id),
  check (retired_id is null or retired_id is distinct from active_id),
  check (pending_id is null or retired_id is null)
);

alter table public.aftercut_avatar_slots enable row level security;
revoke all on public.aftercut_avatar_slots from public, anon, authenticated;
grant select, insert, update on public.aftercut_avatar_slots to service_role;

create function public.aftercut_avatar_reserve(p_owner uuid, p_session uuid, p_expected uuid, p_candidate uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_session is null or p_candidate is null then return false; end if;
  if p_expected is null then
    insert into public.aftercut_avatar_slots (owner_id) values (p_owner)
    on conflict (owner_id) do nothing;
  end if;
  update public.aftercut_avatar_slots
    set pending_id = p_candidate, pending_session = p_session
  where owner_id = p_owner and revision is not distinct from p_expected
    and pending_id is null and retired_id is null and active_id is distinct from p_candidate;
  return found;
end;
$$;

create function public.aftercut_avatar_commit(p_owner uuid, p_session uuid, p_expected uuid, p_candidate uuid, p_revision uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_revision is null or p_revision is not distinct from p_expected then return false; end if;
  update public.aftercut_avatar_slots
    set revision = p_revision, retired_id = active_id, active_id = p_candidate, pending_id = null, pending_session = null
  where owner_id = p_owner and revision is not distinct from p_expected
    and pending_id = p_candidate and pending_session = p_session and retired_id is null;
  return found;
end;
$$;

create function public.aftercut_avatar_abandon(p_owner uuid, p_session uuid, p_candidate uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  -- The gateway calls this only after a definitive outcome/reconciliation.
  update public.aftercut_avatar_slots set retired_id = pending_id, pending_id = null, pending_session = null
    where owner_id = p_owner and pending_id = p_candidate and pending_session = p_session
      and active_id is distinct from p_candidate and retired_id is null;
  return found;
end;
$$;

create function public.aftercut_avatar_revoke(p_owner uuid, p_expected uuid, p_revision uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_revision is null or p_revision is not distinct from p_expected then return false; end if;
  update public.aftercut_avatar_slots set revision = p_revision, retired_id = active_id, active_id = null
    where owner_id = p_owner and revision is not distinct from p_expected and active_id is not null
      and pending_id is null and retired_id is null;
  return found;
end;
$$;

create function public.aftercut_avatar_ack_cleanup(p_owner uuid, p_retired uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  -- The gateway calls this only after the exact scoped object is absent.
  update public.aftercut_avatar_slots set retired_id = null where owner_id = p_owner
    and retired_id = p_retired and active_id is distinct from p_retired and pending_id is null;
  return found;
end;
$$;

revoke all on function public.aftercut_avatar_reserve(uuid, uuid, uuid, uuid),
  public.aftercut_avatar_commit(uuid, uuid, uuid, uuid, uuid), public.aftercut_avatar_abandon(uuid, uuid, uuid),
  public.aftercut_avatar_revoke(uuid, uuid, uuid), public.aftercut_avatar_ack_cleanup(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.aftercut_avatar_reserve(uuid, uuid, uuid, uuid),
  public.aftercut_avatar_commit(uuid, uuid, uuid, uuid, uuid), public.aftercut_avatar_abandon(uuid, uuid, uuid),
  public.aftercut_avatar_revoke(uuid, uuid, uuid), public.aftercut_avatar_ack_cleanup(uuid, uuid)
  to service_role;
commit;
