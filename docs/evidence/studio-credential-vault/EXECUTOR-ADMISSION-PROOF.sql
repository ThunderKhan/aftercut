-- Execute only in a disposable local database after both review-only schemas.
do $test$
declare
  actor text := 'aftercut_studio_vault_executor';
  writer text := 'aftercut_studio_vault_writer';
  private_schema text := 'aftercut_studio_vault_private';
  vault text := private_schema || '.credentials_v1';
  ledger text := private_schema || '.dispatch_admissions_v1';
  r text;
begin
  if exists (select 1 from pg_roles where rolname=actor
      and (rolsuper or rolinherit or rolcreaterole or rolcreatedb or rolcanlogin or rolreplication or rolbypassrls))
  then raise exception 'Unsafe executor attributes'; end if;
  if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname=private_schema and c.relname in ('credentials_v1','dispatch_admissions_v1')
        and c.relrowsecurity and c.relforcerowsecurity) <> 2
  then raise exception 'FORCE RLS required on both tables'; end if;
  foreach r in array array['anon','authenticated','service_role',writer] loop
    if pg_has_role(r,actor,'member') or pg_has_role(actor,r,'member')
       or has_any_column_privilege(r,ledger,'select')
       or has_any_column_privilege(r,ledger,'insert')
       or has_any_column_privilege(r,ledger,'update')
       or has_table_privilege(r,ledger,'delete,truncate')
    then raise exception 'Unexpected role overlap or ledger grant to %',r; end if;
    if r <> writer and (has_schema_privilege(r,private_schema,'usage')
       or has_any_column_privilege(r,vault,'select,insert,update'))
    then raise exception 'Browser/service can reach ordinary credentials: %',r; end if;
  end loop;
  if has_schema_privilege(actor,'aftercut_vault','usage')
     or has_any_column_privilege(actor,'aftercut_vault.credentials_v1','select')
     or has_any_column_privilege(actor,'auth.users','select')
     or has_any_column_privilege(actor,vault,'insert,update')
     or has_table_privilege(actor,vault,'delete,truncate')
     or has_any_column_privilege(actor,ledger,'update')
     or has_table_privilege(actor,ledger,'delete,truncate')
     or has_table_privilege(actor,ledger,'select,insert')
     or has_column_privilege(actor,ledger,'utc_day','select,insert')
     or has_column_privilege(actor,ledger,'account_id','select')
     or has_column_privilege(actor,ledger,'provider','select')
     or has_column_privilege(actor,ledger,'version','select')
     or not has_column_privilege(actor,ledger,'grant_id','select')
  then raise exception 'Executor has incorrect column or owner grants'; end if;
end
$test$;

begin;
set local time zone 'Pacific/Kiritimati';
insert into aftercut_studio_vault_private.credentials_v1
  values ('00000000-0000-4000-8000-000000000001','groq',2,false,'stage1',repeat('A',16),repeat('B',24),repeat('C',22)),
         ('00000000-0000-4000-8000-000000000001','google',1,false,'stage1',repeat('D',16),repeat('E',24),repeat('F',22)),
         ('00000000-0000-4000-8000-000000000001','openrouter',3,true,null,null,null,null),
         ('00000000-0000-4000-8000-000000000002','groq',1,false,'stage1',repeat('G',16),repeat('H',24),repeat('I',22));

-- Previous UTC day from fixture administrator to exercise quota rollover and
-- cross-day grant uniqueness without a mutable app clock or waiting overnight.
insert into aftercut_studio_vault_private.dispatch_admissions_v1
  values ('00000000-0000-4000-8000-000000000001','groq',1,
       (statement_timestamp() at time zone 'UTC')::date - 1, repeat('f',64));

set local role aftercut_studio_vault_executor;
do $test$
declare
  a uuid := '00000000-0000-4000-8000-000000000001';
  b uuid := '00000000-0000-4000-8000-000000000002';
  receipt text;
  affected integer;
begin
  if exists(select 1 from aftercut_studio_vault_private.credentials_v1)
     or exists(select grant_id from aftercut_studio_vault_private.dispatch_admissions_v1)
  then raise exception 'Missing scope does not deny'; end if;
  begin
    insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
      values (a,'groq',2,repeat('e',64));
    raise exception 'Unscoped insert unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;

  perform set_config('aftercut.studio_vault_account','not-a-uuid',true);
  perform set_config('aftercut.studio_vault_provider','groq',true);
  perform set_config('aftercut.studio_vault_version','NaN',true);
  if exists(select 1 from aftercut_studio_vault_private.credentials_v1)
  then raise exception 'Noncanonical selectors did not fail closed'; end if;
  perform set_config('aftercut.studio_vault_account',a::text,true);
  perform set_config('aftercut.studio_vault_version','1',true);
  if exists(select 1 from aftercut_studio_vault_private.credentials_v1)
  then raise exception 'Stale revision remained readable'; end if;
  begin
    insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
      values (a,'groq',1,repeat('e',64));
    raise exception 'Scoped stale revision unexpectedly admitted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('aftercut.studio_vault_provider','openrouter',true);
  perform set_config('aftercut.studio_vault_version','3',true);
  if exists(select 1 from aftercut_studio_vault_private.credentials_v1)
  then raise exception 'Tombstone remained readable'; end if;
  begin
    insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
      values (a,'openrouter',3,repeat('e',64));
    raise exception 'Tombstone unexpectedly admitted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('aftercut.studio_vault_provider','groq',true);
  perform set_config('aftercut.studio_vault_version','2',true);
  if (select count(*) from aftercut_studio_vault_private.credentials_v1) <> 1
     or not exists(
       select 1 from aftercut_studio_vault_private.credentials_v1
         where account_id=a and provider='groq' and version=2 and ciphertext=repeat('B',24))
     or exists(select grant_id from aftercut_studio_vault_private.dispatch_admissions_v1)
  then raise exception 'Wrong tenant/provider/revision or visible prior-day receipt'; end if;

  begin
    insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
      values (b,'groq',2,repeat('e',64));
    raise exception 'Foreign account insert unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,utc_day,grant_id)
      values (a,'groq',2,'2000-01-01',repeat('e',64));
    raise exception 'Explicit/forged UTC date unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
      values (a,'groq',2,'not-opaque');
    raise exception 'Malformed grant accepted';
  exception when check_violation then null;
  end;

  insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
    values (a,'groq',2,repeat('f',64))
    on conflict do nothing returning grant_id into receipt;
  get diagnostics affected = row_count;
  if affected<>0 then raise exception 'Prior-day grant replay admitted'; end if;

  insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
    values (a,'groq',2,repeat('a',64))
    on conflict do nothing returning grant_id into receipt;
  if receipt is distinct from repeat('a',64) then raise exception 'Today slot not admitted'; end if;

  insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
    values (a,'groq',2,repeat('b',64))
    on conflict do nothing returning grant_id into receipt;
  get diagnostics affected = row_count;
  if affected<>0 then raise exception 'Same pair got two daily slots'; end if;

  perform set_config('aftercut.studio_vault_provider','google',true);
  perform set_config('aftercut.studio_vault_version','1',true);
  if exists(select grant_id from aftercut_studio_vault_private.dispatch_admissions_v1)
  then raise exception 'Receipt visible in another provider scope'; end if;
  insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
    values (a,'google',1,repeat('b',64))
    on conflict do nothing returning grant_id into receipt;
  get diagnostics affected = row_count;
  if affected<>0 then raise exception 'Changing provider reset daily quota'; end if;

  perform set_config('aftercut.studio_vault_account',b::text,true);
  perform set_config('aftercut.studio_vault_provider','groq',true);
  if (select count(*) from aftercut_studio_vault_private.credentials_v1) <> 1
     or not exists(
       select 1 from aftercut_studio_vault_private.credentials_v1
         where account_id=b and provider='groq' and version=1 and ciphertext=repeat('H',24))
     or exists(select grant_id from aftercut_studio_vault_private.dispatch_admissions_v1)
  then raise exception 'Second actor cannot isolate credential or receipt'; end if;
  insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
    values (b,'groq',1,repeat('a',64))
    on conflict do nothing returning grant_id into receipt;
  get diagnostics affected = row_count;
  if affected<>0 then raise exception 'Grant reused across actors'; end if;
  insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
    values (b,'groq',1,repeat('c',64))
    on conflict do nothing returning grant_id into receipt;
  if receipt is distinct from repeat('c',64) then raise exception 'Second actor wrongly quota-blocked'; end if;
end
$test$;

reset role;
-- Simulate a committed writer rotation within this offline transaction.
update aftercut_studio_vault_private.credentials_v1 set version=3
  where account_id='00000000-0000-4000-8000-000000000001' and provider='groq';
set local role aftercut_studio_vault_executor;
do $test$
declare
  affected integer;
begin
  perform set_config('aftercut.studio_vault_account','00000000-0000-4000-8000-000000000001',true);
  perform set_config('aftercut.studio_vault_provider','groq',true);
  perform set_config('aftercut.studio_vault_version','2',true);
  if exists(select 1 from aftercut_studio_vault_private.credentials_v1)
  then raise exception 'Old envelope readable after rotation'; end if;
  perform set_config('aftercut.studio_vault_version','3',true);
  if not exists(select 1 from aftercut_studio_vault_private.credentials_v1)
  then raise exception 'Exact newly rotated version not readable'; end if;
  insert into aftercut_studio_vault_private.dispatch_admissions_v1 (account_id,provider,version,grant_id)
    values ('00000000-0000-4000-8000-000000000001','groq',3,repeat('d',64))
    on conflict do nothing;
  get diagnostics affected = row_count;
  if affected<>0 then raise exception 'Rotating the key reset daily quota'; end if;
end
$test$;

reset role;
do $test$
begin
  if (select count(*) from aftercut_studio_vault_private.dispatch_admissions_v1
       where utc_day=(statement_timestamp() at time zone 'UTC')::date) <> 2
  then raise exception 'Wrong actual UTC date or number recorded'; end if;
end
$test$;
commit;

begin;
set local role aftercut_studio_vault_executor;
do $test$
begin
  if nullif(current_setting('aftercut.studio_vault_account',true),'') is not null
     or nullif(current_setting('aftercut.studio_vault_provider',true),'') is not null
     or nullif(current_setting('aftercut.studio_vault_version',true),'') is not null
     or exists(select 1 from aftercut_studio_vault_private.credentials_v1)
     or exists(select grant_id from aftercut_studio_vault_private.dispatch_admissions_v1)
  then raise exception 'Scope leaked after commit'; end if;
  perform set_config('aftercut.studio_vault_account','00000000-0000-4000-8000-000000000002',true);
  perform set_config('aftercut.studio_vault_provider','groq',true);
  perform set_config('aftercut.studio_vault_version','1',true);
  if not exists(select grant_id from aftercut_studio_vault_private.dispatch_admissions_v1
       where grant_id=repeat('c',64)) then raise exception 'Committed receipt missed'; end if;
end
$test$;
rollback;

begin;
set local role aftercut_studio_vault_executor;
do $test$
begin
  if nullif(current_setting('aftercut.studio_vault_account',true),'') is not null
     or nullif(current_setting('aftercut.studio_vault_provider',true),'') is not null
     or nullif(current_setting('aftercut.studio_vault_version',true),'') is not null
     or exists(select 1 from aftercut_studio_vault_private.credentials_v1)
     or exists(select grant_id from aftercut_studio_vault_private.dispatch_admissions_v1)
  then raise exception 'Scope leaked after rollback'; end if;
  raise notice 'PASS: executor grants, FORCE RLS, A/B tuple isolation, tombstone, UTC quota, no refund/rotation reset, replay, and transaction-local reset';
end
$test$;
rollback;
