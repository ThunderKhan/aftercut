-- Disconnected review only. Additive to studio-credential-vault/NOT-APPLIED.sql.
-- Do not run against Supabase/production; migration and login provisioning are separate.
begin;
create role aftercut_studio_vault_executor
  nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema aftercut_studio_vault_private to aftercut_studio_vault_executor;

revoke all on table aftercut_studio_vault_private.credentials_v1
  from aftercut_studio_vault_executor;
grant select (account_id, provider, version, removed, key_version, nonce, ciphertext, tag)
  on table aftercut_studio_vault_private.credentials_v1 to aftercut_studio_vault_executor;

-- The trusted server binds all three canonical values with local set_config in
-- one transaction. Compare canonical text so missing/malformed settings deny
-- matches instead of throwing; runtime SELECT also uses indexed typed predicates.
create policy studio_vault_executor_read on aftercut_studio_vault_private.credentials_v1
  for select to aftercut_studio_vault_executor using (
    not removed
    and account_id::text = pg_catalog.current_setting('aftercut.studio_vault_account', true)
    and provider = pg_catalog.current_setting('aftercut.studio_vault_provider', true)
    and version::text = pg_catalog.current_setting('aftercut.studio_vault_version', true)
  );

-- Quota does not reset when a key is replaced/removed/re-added. No key, model,
-- email, or payload is recorded. No foreign key to the mutable credential row.
create table aftercut_studio_vault_private.dispatch_admissions_v1 (
  account_id uuid not null,
  provider text not null check (provider in ('google', 'groq', 'openrouter')),
  version integer not null check (version between 1 and 2147483646),
  utc_day date not null default ((pg_catalog.statement_timestamp() at time zone 'UTC')::date),
  grant_id text collate "C" not null unique check (grant_id ~ '^[a-f0-9]{64}$'),
  primary key (account_id, utc_day)
);
alter table aftercut_studio_vault_private.dispatch_admissions_v1 enable row level security;
alter table aftercut_studio_vault_private.dispatch_admissions_v1 force row level security;
revoke all on table aftercut_studio_vault_private.dispatch_admissions_v1
  from public, anon, authenticated, service_role, aftercut_studio_vault_writer, aftercut_studio_vault_executor;
grant insert (account_id, provider, version, grant_id), select (grant_id)
  on table aftercut_studio_vault_private.dispatch_admissions_v1 to aftercut_studio_vault_executor;

create policy studio_vault_reservation_insert on aftercut_studio_vault_private.dispatch_admissions_v1
  for insert to aftercut_studio_vault_executor with check (
    account_id::text = pg_catalog.current_setting('aftercut.studio_vault_account', true)
    and provider = pg_catalog.current_setting('aftercut.studio_vault_provider', true)
    and version::text = pg_catalog.current_setting('aftercut.studio_vault_version', true)
    and utc_day = (pg_catalog.statement_timestamp() at time zone 'UTC')::date
    and exists (
      select 1 from aftercut_studio_vault_private.credentials_v1 active
      where active.account_id = dispatch_admissions_v1.account_id
        and active.provider = dispatch_admissions_v1.provider
        and active.version = dispatch_admissions_v1.version
        and not active.removed
    )
  );
-- Tiny receipt for INSERT ... ON CONFLICT DO NOTHING RETURNING grant_id only.
create policy studio_vault_reservation_receipt on aftercut_studio_vault_private.dispatch_admissions_v1
  for select to aftercut_studio_vault_executor using (
    account_id::text = pg_catalog.current_setting('aftercut.studio_vault_account', true)
    and provider = pg_catalog.current_setting('aftercut.studio_vault_provider', true)
    and version::text = pg_catalog.current_setting('aftercut.studio_vault_version', true)
    and utc_day = (pg_catalog.statement_timestamp() at time zone 'UTC')::date
  );
commit;
