-- AC-038 review draft ONLY. Not a discovered/installed migration.
-- Depends on the exact AC-037 project ownership table plus AC-021 lifecycle evidence.
-- This draft intentionally grants no uploads/deletes to account clients. No signed URL issuance.

begin;

create table public.aftercut_project_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  owner_id uuid not null,
  asset_kind text not null check (asset_kind in ('artwork', 'text', 'subtitle')),
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0),
  retention text not null check (retention in ('delete-after-analysis', 'retain-until-delete')),
  state text not null default 'reserved'
    check (state in ('reserved', 'ready', 'pending-cleanup')),
  object_name text generated always as (owner_id::text || '/' || project_id::text || '/' || id::text) stored unique,
  created_at timestamptz not null default statement_timestamp(),
  constraint aftercut_project_assets_owned_parent foreign key (project_id, owner_id)
    references public.aftercut_projects (id, owner_id) on delete restrict,
  constraint aftercut_project_assets_normalized_content check (
    (asset_kind = 'artwork' and mime_type = 'image/png' and size_bytes <= 2097152) or
    (asset_kind = 'text' and mime_type = 'text/plain' and size_bytes <= 131072) or
    (asset_kind = 'subtitle' and mime_type = 'application/x-subrip' and size_bytes <= 131072)
  )
);
create index aftercut_project_assets_owner_project_idx
  on public.aftercut_project_assets (owner_id, project_id);

alter table public.aftercut_project_assets enable row level security;
alter table public.aftercut_project_assets force row level security;
revoke all on table public.aftercut_project_assets from public, anon, authenticated, service_role;
-- Owners may see their own cleanup state. Object bytes have a separate ready gate below.
grant select on table public.aftercut_project_assets to authenticated;
create policy aftercut_asset_metadata_owner_guard on public.aftercut_project_assets
  as restrictive for all to anon, authenticated
  using (
    owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false'
  )
  with check (
    owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false'
  );
create policy aftercut_asset_metadata_select on public.aftercut_project_assets
  for select to authenticated using (true);

-- Abort if this name exists; never repurpose or relax a bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'aftercut-project-assets', 'aftercut-project-assets', false, 2097152,
  array['image/png', 'text/plain', 'application/x-subrip']
);

-- No security-definer privileges. Membership in the
-- owned SQL metadata row, JWT object ownership, and operation must all match.
-- Keep anon out without requiring it to have any asset-metadata table grants.
create policy aftercut_private_asset_anon_read_guard on storage.objects
  as restrictive for select to anon using (bucket_id <> 'aftercut-project-assets');
create policy aftercut_private_asset_read_guard on storage.objects
  as restrictive for select to authenticated
  using (
    bucket_id <> 'aftercut-project-assets'
    or (
      owner_id = (select auth.uid()::text)
      and (select auth.jwt()->>'is_anonymous') = 'false'
      and storage.allow_any_operation(array['object.get_authenticated', 'object.get_authenticated_info'])
      and exists (
        select 1 from public.aftercut_project_assets as asset
        where asset.object_name = storage.objects.name
          and asset.owner_id = (select auth.uid())
          and asset.state = 'ready'
      )
    )
  );

create policy aftercut_private_asset_read on storage.objects
  for select to authenticated using (bucket_id = 'aftercut-project-assets');

-- Scope the restrictions to this bucket so other buckets' policies are untouched.
-- IDs and declared content alone are not proof of validated bytes or consent.
-- No ordinary account client can upload, overwrite, move, or remove here yet.
create policy aftercut_private_asset_insert_guard on storage.objects
  as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'aftercut-project-assets');
create policy aftercut_private_asset_update_guard on storage.objects
  as restrictive for update to anon, authenticated
  using (bucket_id <> 'aftercut-project-assets')
  with check (bucket_id <> 'aftercut-project-assets');
create policy aftercut_private_asset_delete_guard on storage.objects
  as restrictive for delete to anon, authenticated
  using (bucket_id <> 'aftercut-project-assets');

commit;
