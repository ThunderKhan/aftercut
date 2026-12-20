-- Review-only: no automatic migration or hook activation.
-- Apply only on an explicitly approved project while new registrations are OFF.
-- Unexpected schema collision aborts; this policy never replaces another hook.
begin;
create schema aftercut_google_enrollment_internal;
revoke all on schema aftercut_google_enrollment_internal from public, anon, authenticated, service_role;
grant usage on schema aftercut_google_enrollment_internal to supabase_auth_admin;

-- The Auth service provides provider and identity fields from native Google
-- OAuth at first creation. Never reuse this predicate for editable user metadata.
-- No tables, allowlist, keys, email identities, persistence or logging.
create function aftercut_google_enrollment_internal.before_user_created(event jsonb)
returns jsonb language sql immutable security invoker set search_path = '' as $hook$
  with candidate as (
    select event #>> '{user,email}' as account_email,
           event #>> '{user,user_metadata,email}' as provider_email
  )
  select case when
    event #>> '{metadata,name}' = 'before-user-created'
    and event #> '{user,is_anonymous}' = 'false'::jsonb
    and event #>> '{user,app_metadata,provider}' = 'google'
    and event #> '{user,app_metadata,providers}' = '["google"]'::jsonb
    and event #>> '{user,user_metadata,iss}' in (
      'https://accounts.google.com', 'accounts.google.com',
      'https://www.googleapis.com/userinfo/v2/me'
    )
    and event #> '{user,user_metadata,email_verified}' = 'true'::jsonb
    and jsonb_typeof(event #> '{user,user_metadata,sub}') = 'string'
    and (event #>> '{user,user_metadata,sub}') collate "C" ~ '^[!-~]{1,255}$'
    and jsonb_typeof(event #> '{user,email}') = 'string'
    and jsonb_typeof(event #> '{user,user_metadata,email}') = 'string'
    and (account_email collate "C") ~ '^[^[:space:][:cntrl:]@]+@[A-Za-z0-9-]+([.][A-Za-z0-9-]+)+$'
    and length(account_email) <= 254
    and lower(account_email collate "C") = lower(provider_email collate "C")
  then '{}'::jsonb
  else '{"error":{"http_code":403,"message":"Registration is not available for this account."}}'::jsonb
  end
  from candidate;
$hook$;

revoke all on function aftercut_google_enrollment_internal.before_user_created(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function aftercut_google_enrollment_internal.before_user_created(jsonb) to supabase_auth_admin;
commit;
