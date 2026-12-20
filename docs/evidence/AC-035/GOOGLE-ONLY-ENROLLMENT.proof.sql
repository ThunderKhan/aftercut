-- Test only in a disposable disconnected Postgres DB with synthetic Supabase role names.
begin;
do $test$
declare
  schema_name text := 'aftercut_google_enrollment_internal';
  target regprocedure := 'aftercut_google_enrollment_internal.before_user_created(jsonb)'::regprocedure;
  role_name text;
begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(role_name, schema_name, 'usage')
      or has_function_privilege(role_name, target, 'execute')
    then raise exception 'Unexpected schema / hook access'; end if;
  end loop;
  if not has_schema_privilege('supabase_auth_admin', schema_name, 'usage')
    or has_schema_privilege('supabase_auth_admin', schema_name, 'create')
    or not has_function_privilege('supabase_auth_admin', target, 'execute')
    or (select prosecdef from pg_proc where oid = target)
  then raise exception 'Unexpected hook authorization'; end if;
  if exists (
    select 1 from pg_class where relnamespace = schema_name::regnamespace
  ) then raise exception 'Policy must not create storage'; end if;
end
$test$;

set local role supabase_auth_admin;
do $test$
declare
  event jsonb := '{
    "metadata":{"name":"before-user-created"},
    "user":{"email":"filmmaker@example.invalid","is_anonymous":false,
      "app_metadata":{"provider":"google","providers":["google"]},
      "user_metadata":{"iss":"https://accounts.google.com","sub":"some-case-sensitive-Google-ID",
        "email":"Filmmaker@example.invalid","email_verified":true}
    }
  }';
  sample jsonb;
  denial jsonb := '{"error":{"http_code":403,"message":"Registration is not available for this account."}}';
  allow_count int := 0;
  deny_count int := 0;
begin
  foreach sample in array array[
    event,
    jsonb_set(event,'{user,user_metadata,iss}','"accounts.google.com"'),
    jsonb_set(event,'{user,user_metadata,iss}','"https://www.googleapis.com/userinfo/v2/me"'),
    jsonb_set(event,'{user,user_metadata,sub}',to_jsonb(repeat('a',255)))
  ] loop
    if aftercut_google_enrollment_internal.before_user_created(sample) is distinct from '{}'::jsonb
      then raise exception 'Expected native verified Google event to be accepted'; end if;
    allow_count := allow_count + 1;
  end loop;
  foreach sample in array array[
    null::jsonb, 'null'::jsonb, '{}'::jsonb, '[]'::jsonb, event #- '{user}',
    event #- '{metadata,name}', jsonb_set(event,'{metadata,name}','"other-hook"'),
    event #- '{user,is_anonymous}', jsonb_set(event,'{user,is_anonymous}','true'),
    jsonb_set(event,'{user,is_anonymous}','"false"'),
    event #- '{user,app_metadata,provider}', jsonb_set(event,'{user,app_metadata,provider}','"email"'),
    jsonb_set(event,'{user,app_metadata,provider}','"anonymous"'),
    jsonb_set(event,'{user,app_metadata,provider}','"github"'),
    event #- '{user,app_metadata,providers}', jsonb_set(event,'{user,app_metadata,providers}','"google"'),
    jsonb_set(event,'{user,app_metadata,providers}','["email","google"]'),
    event #- '{user,user_metadata,iss}', jsonb_set(event,'{user,user_metadata,iss}','"example.invalid"'),
    jsonb_set(event,'{user,user_metadata,iss}','"https://accounts.google.com/"'),
    event #- '{user,user_metadata,sub}', jsonb_set(event,'{user,user_metadata,sub}','42'),
    jsonb_set(event,'{user,user_metadata,sub}','""'), jsonb_set(event,'{user,user_metadata,sub}','"with space"'),
    jsonb_set(event,'{user,user_metadata,sub}','"non-ASCII-ś"'),
    jsonb_set(event,'{user,user_metadata,sub}',to_jsonb(repeat('a',256))),
    event #- '{user,user_metadata,email_verified}', jsonb_set(event,'{user,user_metadata,email_verified}','false'),
    jsonb_set(event,'{user,user_metadata,email_verified}','"true"'),
    event #- '{user,email}', event #- '{user,user_metadata,email}',
    jsonb_set(event,'{user,email}','42'), jsonb_set(event,'{user,user_metadata,email}','42'),
    jsonb_set(event,'{user,email}','"another@example.invalid"'),
    jsonb_set(event,'{user,user_metadata,email}','" filmmaker@example.invalid"'),
    jsonb_set(jsonb_set(event,'{user,email}','"malformed@example"'),'{user,user_metadata,email}','"malformed@example"'),
    jsonb_set(jsonb_set(event,'{user,email}',to_jsonb(repeat('a',241) || '@example.invalid')),
      '{user,user_metadata,email}',to_jsonb(repeat('a',241) || '@example.invalid'))
  ] loop
    if aftercut_google_enrollment_internal.before_user_created(sample) is distinct from denial
      then raise exception 'Expected generic denial for non-qualifying event'; end if;
    deny_count := deny_count + 1;
  end loop;
  raise notice '% accepted and % denied synthetic events, with private invoker-only role checks', allow_count, deny_count;
end
$test$;
reset role;
rollback;
