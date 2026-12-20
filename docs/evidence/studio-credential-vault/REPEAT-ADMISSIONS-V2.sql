-- Ordinary signed-in Studio, one localhost development process only.
-- Forward-only: after repeat admissions, do not delete receipts to restore a
-- daily constraint. Disable AFTERCUT_STUDIO_BYOK_SEND to stop new inference.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '20s';

lock table only aftercut_studio_vault_private.dispatch_admissions_v1 in access exclusive mode;
do $guard$
begin
  if not exists (
    select 1 from pg_catalog.pg_class
    where oid = 'aftercut_studio_vault_private.dispatch_admissions_v1'::regclass
      and relrowsecurity and relforcerowsecurity
  ) or not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'aftercut_studio_vault_private.dispatch_admissions_v1'::regclass
      and conname = 'dispatch_admissions_v1_pkey'
      and contype = 'p' and convalidated
      and pg_catalog.pg_get_constraintdef(oid) = 'PRIMARY KEY (account_id, utc_day)'
  ) or not exists (
    select 1 from pg_catalog.pg_constraint guard
    join pg_catalog.pg_index idx on idx.indexrelid = guard.conindid
    where guard.conrelid = 'aftercut_studio_vault_private.dispatch_admissions_v1'::regclass
      and guard.conname = 'dispatch_admissions_v1_grant_id_key'
      and guard.contype = 'u' and guard.convalidated
      and pg_catalog.pg_get_constraintdef(guard.oid) = 'UNIQUE (grant_id)'
      and idx.indisunique and idx.indisvalid and idx.indisready
  ) then
    raise exception 'Unexpected Studio admission ledger; migration stopped without changes';
  end if;
end
$guard$;

-- The transaction-local marker is a rollout guard, not an authorization
-- credential. All existing RLS scoping conditions remain in force.
alter policy studio_vault_reservation_insert on aftercut_studio_vault_private.dispatch_admissions_v1
  with check (
    pg_catalog.current_setting('aftercut.studio_admission_protocol', true) = 'exact-grant-v2'
    and account_id::text = pg_catalog.current_setting('aftercut.studio_vault_account', true)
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

alter table only aftercut_studio_vault_private.dispatch_admissions_v1
  drop constraint dispatch_admissions_v1_pkey restrict;
-- Preserve the old account/day lookup without enforcing a quota.
-- The separate unique, global grant_id constraint is never changed.
create index dispatch_admissions_v1_account_day_idx
  on aftercut_studio_vault_private.dispatch_admissions_v1 (account_id, utc_day);
commit;
