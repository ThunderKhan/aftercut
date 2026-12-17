-- AC-037 review draft ONLY. Not a discovered/installed migration.
-- Do not apply or expose until isolated AC-035 and AC-036 verification.
-- Projection: Aftercut Project v1; guest records never reach this table automatically.

begin;

create schema aftercut_internal;
revoke all on schema aftercut_internal from public, anon, authenticated, service_role;

create table public.aftercut_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete restrict,
  schema_version smallint not null default 1 check (schema_version = 1),
  revision uuid not null default gen_random_uuid(),
  -- Caller supplies the known revision only during an update; trigger consumes it.
  expected_revision uuid check (expected_revision is null),
  topic text not null check (char_length(btrim(topic)) between 1 and 160),
  release_type text check (release_type in ('song', 'film', 'music-video', 'trailer')),
  language text not null default 'en' check (char_length(btrim(language)) between 1 and 64),
  brief text check (char_length(btrim(brief)) between 1 and 1200),
  protected_facts text[] check (protected_facts is null or (
    coalesce(array_ndims(protected_facts), 1) = 1 and cardinality(protected_facts) <= 12
    and octet_length(protected_facts::text) <= 24576
  )),
  credits text[] check (credits is null or (
    coalesce(array_ndims(credits), 1) = 1 and cardinality(credits) <= 12
    and octet_length(credits::text) <= 12288
  )),
  links text[] check (links is null or (
    coalesce(array_ndims(links), 1) = 1 and cardinality(links) <= 12
    and octet_length(links::text) <= 98304
  )),
  theme text check (theme in ('system', 'dark', 'light')),
  provider text check (provider ~ '^[A-Za-z0-9_.-]{1,128}$'),
  model text check (
    char_length(model) <= 256 and model ~ '^[A-Za-z0-9_.-]+(/[A-Za-z0-9_.-]+)*$'
  ),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint aftercut_projects_model_pair check ((provider is null) = (model is null)),
  constraint aftercut_projects_owned_key unique (id, owner_id)
);

create index aftercut_projects_owner_updated_idx
  on public.aftercut_projects (owner_id, updated_at desc, id);

alter table public.aftercut_projects enable row level security;
alter table public.aftercut_projects force row level security;
revoke all on table public.aftercut_projects from public, anon, authenticated, service_role;
grant select (
  id, owner_id, schema_version, revision, topic, release_type, language, brief,
  protected_facts, credits, links, theme, provider, model, created_at, updated_at
) on public.aftercut_projects to authenticated;
grant insert (
  topic, release_type, language, brief, protected_facts, credits, links, theme, provider, model
) on public.aftercut_projects to authenticated;
grant update (
  expected_revision, topic, release_type, language, brief, protected_facts, credits, links, theme, provider, model
) on public.aftercut_projects to authenticated;
-- No direct DELETE grant/policy. AC-038 must reconcile all restricted asset
-- metadata and actual Storage objects before an AC-037 delete can complete.

-- This restriction still applies if a future permissive policy is added.
-- Missing is_anonymous is denied, as are Supabase's anonymous Auth users.
create policy aftercut_account_project_owner_guard on public.aftercut_projects
  as restrictive for all to anon, authenticated
  using (
    owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false'
  )
  with check (
    owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false'
  );

create policy aftercut_account_project_select on public.aftercut_projects
  for select to authenticated using (true);
create policy aftercut_account_project_insert on public.aftercut_projects
  for insert to authenticated with check (true);
create policy aftercut_account_project_update on public.aftercut_projects
  for update to authenticated using (true) with check (true);

create function aftercut_internal.compare_project_revision()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.expected_revision is null or new.expected_revision <> old.revision then
    raise exception using errcode = 'PT409', message = 'Project revision changed.';
  end if;

  new.expected_revision := null;
  new.revision := pg_catalog.gen_random_uuid();
  new.updated_at := pg_catalog.statement_timestamp();
  return new;
end;
$$;

revoke all on function aftercut_internal.compare_project_revision()
  from public, anon, authenticated, service_role;
-- No schema USAGE for authenticated; this grant is only for trigger execution.
grant execute on function aftercut_internal.compare_project_revision() to authenticated;
create trigger aftercut_projects_compare_revision
  before update on public.aftercut_projects
  for each row execute function aftercut_internal.compare_project_revision();

commit;
