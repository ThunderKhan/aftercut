-- Offline review only. Not an installed migration. No credentials or live data.
begin;
create role aftercut_studio_vault_writer nologin noinherit nobypassrls;
create schema aftercut_studio_vault_private;
revoke all on schema aftercut_studio_vault_private from public, anon, authenticated, service_role;
grant usage on schema aftercut_studio_vault_private to aftercut_studio_vault_writer;

create table aftercut_studio_vault_private.credentials_v1 (
  account_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('google', 'groq', 'openrouter')),
  version integer not null check (version between 1 and 2147483646),
  removed boolean not null,
  key_version text,
  nonce text,
  ciphertext text,
  tag text,
  primary key (account_id, provider),
  check (
    (removed and key_version is null and nonce is null and ciphertext is null and tag is null)
    or (not removed
      and key_version is not null and key_version ~ '^[A-Za-z][A-Za-z0-9_-]{1,19}$'
      and nonce is not null and nonce ~ '^[A-Za-z0-9_-]{16}$'
      and ciphertext is not null and length(ciphertext) between 22 and 683 and ciphertext ~ '^[A-Za-z0-9_-]+$'
      and tag is not null and tag ~ '^[A-Za-z0-9_-]{22}$')
  )
);
alter table aftercut_studio_vault_private.credentials_v1 enable row level security;
alter table aftercut_studio_vault_private.credentials_v1 force row level security;
revoke all on table aftercut_studio_vault_private.credentials_v1
  from public, anon, authenticated, service_role, aftercut_studio_vault_writer;
grant select (account_id, provider, version, removed, key_version),
      insert (account_id, provider, version, removed, key_version, nonce, ciphertext, tag),
      update (version, removed, key_version, nonce, ciphertext, tag)
  on table aftercut_studio_vault_private.credentials_v1 to aftercut_studio_vault_writer;

-- Only the trusted server connection can set this local principal. It must set
-- it from a revalidated ordinary Studio session, never body/query/cookie claims.
-- A missing setting denies all reads and writes, including after pool reuse.
create policy studio_vault_read on aftercut_studio_vault_private.credentials_v1
  for select to aftercut_studio_vault_writer using (
    account_id = nullif(pg_catalog.current_setting('aftercut.studio_vault_account', true), '')::uuid
  );
create policy studio_vault_insert on aftercut_studio_vault_private.credentials_v1
  for insert to aftercut_studio_vault_writer with check (
    account_id = nullif(pg_catalog.current_setting('aftercut.studio_vault_account', true), '')::uuid
  );
create policy studio_vault_update on aftercut_studio_vault_private.credentials_v1
  for update to aftercut_studio_vault_writer using (
    account_id = nullif(pg_catalog.current_setting('aftercut.studio_vault_account', true), '')::uuid
  ) with check (
    account_id = nullif(pg_catalog.current_setting('aftercut.studio_vault_account', true), '')::uuid
  );
commit;
