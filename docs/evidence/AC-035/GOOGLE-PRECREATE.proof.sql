-- Run ONLY in an ephemeral, disconnected PostgreSQL test database containing
-- the unmodified review SQL and synthetic Supabase role names. No remote setup.
begin;

do $test$
declare
  r text;
  f regprocedure := 'aftercut_signup_private.before_user_created(jsonb)'::regprocedure;
begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(r, 'aftercut_signup_private', 'usage')
       or has_function_privilege(r, f, 'execute')
       or has_any_column_privilege(r, 'aftercut_signup_private.google_signup_allowlist', 'select')
    then raise exception 'Unexpected hook/table visibility'; end if;
  end loop;
  if not has_schema_privilege('supabase_auth_admin', 'aftercut_signup_private', 'usage')
     or not has_function_privilege('supabase_auth_admin', f, 'execute')
     or not has_column_privilege('supabase_auth_admin','aftercut_signup_private.google_signup_allowlist','google_sub','select')
     or has_schema_privilege('supabase_auth_admin','aftercut_signup_private','create')
     or has_any_column_privilege('supabase_auth_admin','aftercut_signup_private.google_signup_allowlist','insert')
     or has_any_column_privilege('supabase_auth_admin','aftercut_signup_private.google_signup_allowlist','update')
     or has_table_privilege('supabase_auth_admin','aftercut_signup_private.google_signup_allowlist','delete')
  then raise exception 'Unexpected hook grants'; end if;
  if (select prosecdef from pg_proc where oid = f) then raise exception 'Invoker required'; end if;
end $test$;

-- This event is synthetic. Real provider credentials/identities aren't used.
create function pg_temp.fixture() returns jsonb language sql as $$
  select '{"metadata":{"name":"before-user-created"},"user":{
    "email":"test@example.invalid","is_anonymous":false,"identities":[],
    "app_metadata":{"provider":"google","providers":["google"]},
    "user_metadata":{"iss":"https://accounts.google.com","sub":"100000000000000000001",
                     "email":"test@example.invalid","email_verified":true}
  }}'::jsonb;
$$;

set local role supabase_auth_admin;
do $test$
begin
  if aftercut_signup_private.before_user_created(pg_temp.fixture()) #>> '{error,http_code}' is distinct from '403'
  then raise exception 'Empty allowlist must reject'; end if;
end $test$;
reset role;

insert into aftercut_signup_private.google_signup_allowlist(google_sub,email)
values ('100000000000000000001','test@example.invalid');
set local role supabase_auth_admin;

do $test$
declare
  e jsonb := pg_temp.fixture();
  sample jsonb;
begin
  if aftercut_signup_private.before_user_created(e) is distinct from '{}'::jsonb
    then raise exception 'Expected matching verified Google subject + email'; end if;
  if aftercut_signup_private.before_user_created(jsonb_set(e,'{user,user_metadata,iss}','"https://www.googleapis.com/userinfo/v2/me"')) is distinct from '{}'::jsonb
    then raise exception 'Expected exact native Google UserInfo result to match'; end if;
  foreach sample in array array[
    null::jsonb, 'null'::jsonb, '{}'::jsonb,
    e #- '{metadata,name}', jsonb_set(e,'{metadata,name}','"other-hook"'),
    e #- '{user}', e #- '{user,is_anonymous}', jsonb_set(e,'{user,is_anonymous}','true'),
    jsonb_set(e,'{user,app_metadata,provider}','"email"'),
    jsonb_set(e,'{user,app_metadata,provider}','"anonymous"'),
    e #- '{user,app_metadata,provider}', e #- '{user,app_metadata,providers}',
    jsonb_set(e,'{user,app_metadata,providers}','["email","google"]'),
    e #- '{user,user_metadata,iss}', jsonb_set(e,'{user,user_metadata,iss}','"example.invalid"'),
    e #- '{user,user_metadata,sub}', jsonb_set(e,'{user,user_metadata,sub}','"200000000000000000002"'),
    jsonb_set(e,'{user,user_metadata,sub}','100000000000000000001'),
    e #- '{user,user_metadata,email_verified}', jsonb_set(e,'{user,user_metadata,email_verified}','false'),
    jsonb_set(e,'{user,user_metadata,email_verified}','"true"'), e #- '{user,email}',
    jsonb_set(e,'{user,email}','"other@example.invalid"'), e #- '{user,user_metadata,email}',
    jsonb_set(e,'{user,user_metadata,email}','"other@example.invalid"'),
    jsonb_set(jsonb_set(e,'{user,email}','"other@example.invalid"'),'{user,user_metadata,email}','"other@example.invalid"')
  ] loop
    if aftercut_signup_private.before_user_created(sample) is distinct from
       '{"error":{"http_code":403,"message":"Registration is not available for this account."}}'::jsonb
    then raise exception 'Unexpected acceptance or non-generic error in negative fixture'; end if;
  end loop;
end $test$;
reset role;
rollback;
