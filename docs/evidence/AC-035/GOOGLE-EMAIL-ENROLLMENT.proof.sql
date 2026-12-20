-- Disposable, disconnected Postgres only; run the Google and combined review
-- definitions first. No auth schema, users, external accounts, or mail.
begin;
do $test$
declare
  schema_name text := 'aftercut_google_email_internal';
  routine regprocedure := 'aftercut_google_email_internal.before_user_created(jsonb)'::regprocedure;
  role_name text;
begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(role_name, schema_name, 'usage')
      or has_function_privilege(role_name, routine, 'execute')
    then raise exception 'Unexpected client access'; end if;
  end loop;
  if not has_schema_privilege('supabase_auth_admin', schema_name, 'usage')
    or has_schema_privilege('supabase_auth_admin', schema_name, 'create')
    or not has_function_privilege('supabase_auth_admin', routine, 'execute')
    or (select prosecdef from pg_proc where oid = routine)
    or exists (select 1 from pg_class where relnamespace = schema_name::regnamespace)
  then raise exception 'Unexpected hook properties'; end if;
end
$test$;
set local role supabase_auth_admin;
do $test$
declare
  mail jsonb := '{"metadata":{"name":"before-user-created"},"user":{"email":"film@example.invalid","is_anonymous":false,
    "app_metadata":{"provider":"email","providers":["email"]},"user_metadata":{}}}';
  google jsonb := '{"metadata":{"name":"before-user-created"},"user":{"email":"film@example.invalid","is_anonymous":false,
    "app_metadata":{"provider":"google","providers":["google"]},
    "user_metadata":{"iss":"https://accounts.google.com","sub":"caseSensitiveId","email":"Film@example.invalid","email_verified":true}}}';
  sample jsonb;
  denial jsonb := '{"error":{"http_code":403,"message":"Registration is not available for this account."}}';
  allow_count int := 0;
  deny_count int := 0;
begin
  foreach sample in array array[mail, google, jsonb_set(mail,'{user,phone}','""'),
    jsonb_set(mail,'{user,user_metadata}','{"email_verified":false}')] loop
    if aftercut_google_email_internal.before_user_created(sample) is distinct from '{}'::jsonb
    then raise exception 'Expected native Google or pending native Email registration'; end if;
    allow_count := allow_count + 1;
  end loop;
  foreach sample in array array[null::jsonb, '{}'::jsonb, mail #- '{metadata}', mail #- '{user,email}',
    jsonb_set(mail,'{metadata,name}','"another-hook"'), jsonb_set(mail,'{user,is_anonymous}','true'),
    jsonb_set(mail,'{user,email}','"no-domain"'), jsonb_set(mail,'{user,email}','" spaced@example.invalid"'),
    jsonb_set(mail,'{user,email}','12'), jsonb_set(mail,'{user,phone}','"000"'),
    jsonb_set(mail,'{user,app_metadata,provider}','"github"'),
    jsonb_set(mail,'{user,app_metadata,providers}','["email","phone"]'),
    jsonb_set(mail,'{user,app_metadata,providers}','"email"'),
    jsonb_set(mail,'{user,email_confirmed_at}','"2026-12-01T12:00:00Z"'),
    jsonb_set(mail,'{user,confirmed_at}','"2026-12-01T12:00:00Z"'),
    jsonb_set(google,'{user,user_metadata,email_verified}','false'),
    jsonb_set(google,'{user,user_metadata,email}','"somebody-else@example.invalid"')] loop
    if aftercut_google_email_internal.before_user_created(sample) is distinct from denial
    then raise exception 'Expected generic refusal'; end if;
    deny_count := deny_count + 1;
  end loop;
  if aftercut_google_enrollment_internal.before_user_created(mail) is distinct from denial
  then raise exception 'Existing Google-only policy must remain unchanged'; end if;
  raise notice '% accepted and % denied synthetic events; Google-only rejects Email', allow_count, deny_count;
end
$test$;
reset role;
rollback;
