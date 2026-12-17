-- REVIEW EVIDENCE ONLY. Not an automatic migration. No SQL has been applied.
-- Review role grants and Data API schema settings before an owner-approved rollout.
begin;

create schema aftercut_vault;
revoke all on schema aftercut_vault from public, anon, authenticated, service_role;
grant usage on schema aftercut_vault to service_role;

create table aftercut_vault.credentials_v1 (
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('xai', 'google', 'openrouter', 'groq', 'openai', 'anthropic', 'nvidia')),
  version integer not null check (version between 1 and 2147483646),
  updated_at timestamptz not null default statement_timestamp(),
  removed boolean not null,
  fingerprint text,
  key_version text,
  nonce text,
  ciphertext text,
  tag text,
  primary key (owner_id, provider),
  check (
    (removed and fingerprint is null and key_version is null and nonce is null and ciphertext is null and tag is null)
    or
    (not removed
      and fingerprint is not null and fingerprint ~ '^[a-f0-9]{16}$'
      and key_version is not null and key_version ~ '^[A-Za-z][A-Za-z0-9_-]{1,19}$'
      and nonce is not null and nonce ~ '^[A-Za-z0-9_-]{16}$'
      and ciphertext is not null and length(ciphertext) between 22 and 683 and ciphertext ~ '^[A-Za-z0-9_-]+$'
      and tag is not null and tag ~ '^[A-Za-z0-9_-]{22}$')
  )
);

-- Dedicated vault is unreachable to browser roles. The server validates the
-- permanent account/session on every route and always filters storage by owner.
alter table aftercut_vault.credentials_v1 enable row level security;
alter table aftercut_vault.credentials_v1 force row level security;
revoke all on table aftercut_vault.credentials_v1 from public, anon, authenticated, service_role;
grant select, insert on table aftercut_vault.credentials_v1 to service_role;
grant update (version, updated_at, removed, fingerprint, key_version, nonce, ciphertext, tag)
  on table aftercut_vault.credentials_v1 to service_role;

commit;
