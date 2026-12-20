-- Disposable local database only. Fictitious credentials are encrypted-shape sentinels.
begin;
do $test$
declare
  r text;
  t text := 'aftercut_studio_vault_private.credentials_v1';
begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(r, 'aftercut_studio_vault_private', 'usage') or
       has_any_column_privilege(r, t, 'select') or has_any_column_privilege(r, t, 'insert')
       or has_any_column_privilege(r, t, 'update')
    then raise exception 'Browser or existing service role must not reach ordinary storage'; end if;
  end loop;
  if has_schema_privilege('aftercut_studio_vault_writer', 'aftercut_vault', 'usage')
     or has_any_column_privilege('aftercut_studio_vault_writer', 'aftercut_vault.credentials_v1', 'select')
     or has_any_column_privilege('aftercut_studio_vault_writer', 'auth.users', 'select')
     or has_table_privilege('aftercut_studio_vault_writer', t, 'delete')
     or has_column_privilege('aftercut_studio_vault_writer', t, 'ciphertext', 'select')
     or has_column_privilege('aftercut_studio_vault_writer', t, 'nonce', 'select')
     or has_column_privilege('aftercut_studio_vault_writer', t, 'tag', 'select')
     or has_column_privilege('aftercut_studio_vault_writer', t, 'account_id', 'update')
     or has_column_privilege('aftercut_studio_vault_writer', t, 'provider', 'update')
  then raise exception 'Credential role has a forbidden privilege'; end if;
end
$test$;

set local role aftercut_studio_vault_writer;
do $test$
declare
  a uuid := '00000000-0000-4000-8000-000000000001';
  b uuid := '00000000-0000-4000-8000-000000000002';
  affected int;
begin
  if exists(select 1 from aftercut_studio_vault_private.credentials_v1)
  then raise exception 'Unscoped reads must deny'; end if;
  begin
    insert into aftercut_studio_vault_private.credentials_v1 values (a,'groq',1,true,null,null,null,null);
    raise exception 'Unscoped inserts must deny';
  exception when insufficient_privilege then null;
  end;

  perform set_config('aftercut.studio_vault_account', a::text, true);
  insert into aftercut_studio_vault_private.credentials_v1
    values (a,'groq',1,false,'stage1',repeat('A',16),repeat('B',24),repeat('C',22));
  begin
    insert into aftercut_studio_vault_private.credentials_v1 values (b,'openrouter',1,true,null,null,null,null);
    raise exception 'Forged foreign insert must deny';
  exception when insufficient_privilege then null;
  end;

  perform set_config('aftercut.studio_vault_account', b::text, true);
  if exists(select 1 from aftercut_studio_vault_private.credentials_v1)
  then raise exception 'Other account can infer the first key'; end if;
  insert into aftercut_studio_vault_private.credentials_v1
    values (b,'groq',1,false,'stage1',repeat('D',16),repeat('E',24),repeat('F',22));
  update aftercut_studio_vault_private.credentials_v1 set version = 2 where account_id = a;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Foreign update touched the first account'; end if;

  perform set_config('aftercut.studio_vault_account', a::text, true);
  if (select count(*) from aftercut_studio_vault_private.credentials_v1) <> 1
  then raise exception 'The first account did not retain isolated readiness'; end if;
  update aftercut_studio_vault_private.credentials_v1 set version = 3 where account_id = a and provider = 'groq' and version = 2;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'A stale mutation was accepted'; end if;
  update aftercut_studio_vault_private.credentials_v1
    set version=2, ciphertext=repeat('Y',24), nonce=repeat('Z',16), tag=repeat('W',22), key_version='stage2'
    where account_id=a and provider='groq' and version=1;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Expected one exact-account replacement'; end if;
  update aftercut_studio_vault_private.credentials_v1
    set version=3, removed=true, ciphertext=null, nonce=null, tag=null, key_version=null
    where account_id=a and provider='groq' and version=2 and not removed;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Expected one exact-account removal'; end if;
  if not exists(select 1 from aftercut_studio_vault_private.credentials_v1
      where account_id=a and provider='groq' and version=3 and removed and key_version is null)
  then raise exception 'Removal must keep only a version tombstone'; end if;
end
$test$;
reset role;
rollback;

begin;
set local role aftercut_studio_vault_writer;
do $test$
begin
  if nullif(current_setting('aftercut.studio_vault_account', true), '') is not null
  then raise exception 'Transaction-local account did not clear'; end if;
  if exists(select 1 from aftercut_studio_vault_private.credentials_v1)
  then raise exception 'Context leaked across pooled transactions'; end if;
  raise notice 'PASS: separate browser/service/owner roles, no envelope reads, scoped A/B, CAS, removal and pooled-context reset';
end
$test$;
rollback;
