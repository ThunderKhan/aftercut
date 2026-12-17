-- AC-039 source review only. No SQL run. Not a migration.
-- Prerequisite: reviewed AC-037 project ownership/CAS schema, auth evidence.
begin;

alter table public.aftercut_projects
  add column guest_source_id uuid,
  add column guest_source_revision uuid,
  add column guest_payload_digest text,
  add constraint aftercut_guest_source_tuple check (
    (guest_source_id is null and guest_source_revision is null and guest_payload_digest is null)
    or
    (guest_source_id is not null and guest_source_revision is not null and
      guest_payload_digest is not null and guest_payload_digest ~ '^[a-f0-9]{64}$')
  ),
  add constraint aftercut_one_guest_project_per_owner unique (owner_id, guest_source_id);

-- These are reconciliation identifiers for the authenticated user's own copy,
-- not a claim on a foreign browser draft. No update grants; origin is immutable.
grant select (guest_source_id, guest_source_revision, guest_payload_digest)
  on public.aftercut_projects to authenticated;
grant insert (guest_source_id, guest_source_revision, guest_payload_digest)
  on public.aftercut_projects to authenticated;

commit;
