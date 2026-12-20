-- Review artifact only. This is NOT an installed or automatically applied migration.
-- For a separately approved clean Google-only test project, not a shared production instance.
-- Refuse name collisions rather than adopting an existing schema, table, or policy.
begin;
create schema aftercut_signup_private;
revoke all on schema aftercut_signup_private from public, anon, authenticated, service_role;
grant usage on schema aftercut_signup_private to supabase_auth_admin;

-- Empty until an operator approves a specific, independently verified Google subject + email.
-- No automatic inserts, writes by app roles, public API, real test identities, or domain patterns.
create table aftercut_signup_private.google_signup_allowlist (
  google_sub text collate "C" primary key check (google_sub ~ '^[0-9]{6,64}$'),
  email text collate "C" not null unique check (
    email = lower(email) and email = btrim(email) and length(email) <= 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  )
);
alter table aftercut_signup_private.google_signup_allowlist enable row level security;
revoke all on table aftercut_signup_private.google_signup_allowlist
  from public, anon, authenticated, service_role, supabase_auth_admin;
grant select (google_sub, email) on aftercut_signup_private.google_signup_allowlist to supabase_auth_admin;
create policy auth_hook_lookup on aftercut_signup_private.google_signup_allowlist
  for select to supabase_auth_admin using (true);

create function aftercut_signup_private.before_user_created(event jsonb)
returns jsonb language sql stable security invoker set search_path = '' as $hook$
  select case when
    event #>> '{metadata,name}' = 'before-user-created'
    and event #> '{user,is_anonymous}' = 'false'::jsonb
    and event #>> '{user,app_metadata,provider}' = 'google'
    and event #> '{user,app_metadata,providers}' = '["google"]'::jsonb
    -- On the external CREATE path GoTrue supplies user_metadata from the verified
    -- provider response. It is NOT an authority for later sign-ins or account edits.
    -- GoTrue's native adapter uses the fixed Google UserInfo URL as its issuer
    -- when the OAuth response contains no ID token.
    and event #>> '{user,user_metadata,iss}' in (
      'https://accounts.google.com', 'accounts.google.com',
      'https://www.googleapis.com/userinfo/v2/me'
    )
    and event #> '{user,user_metadata,email_verified}' = 'true'::jsonb
    and jsonb_typeof(event #> '{user,user_metadata,sub}') = 'string'
    and jsonb_typeof(event #> '{user,user_metadata,email}') = 'string'
    and jsonb_typeof(event #> '{user,email}') = 'string'
    and lower((event #>> '{user,user_metadata,email}') collate "C")
          = lower((event #>> '{user,email}') collate "C")
    and exists (
      select 1 from aftercut_signup_private.google_signup_allowlist as approved
      where approved.google_sub = (event #>> '{user,user_metadata,sub}')
        and approved.email = lower((event #>> '{user,email}') collate "C")
    )
  then '{}'::jsonb
  else '{"error":{"http_code":403,"message":"Registration is not available for this account."}}'::jsonb
  end;
$hook$;

revoke all on function aftercut_signup_private.before_user_created(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function aftercut_signup_private.before_user_created(jsonb) to supabase_auth_admin;
commit;
