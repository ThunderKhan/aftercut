-- Review only. Not installed by the application; keep signup OFF during swaps.
-- Requires the existing specifically reviewed Google-only predicate on this
-- project; only the trusted native Email provider adds a registration branch.
begin;
create schema aftercut_google_email_internal;
revoke all on schema aftercut_google_email_internal from public, anon, authenticated, service_role;
grant usage on schema aftercut_google_email_internal to supabase_auth_admin;

create function aftercut_google_email_internal.before_user_created(event jsonb)
returns jsonb language sql immutable security invoker set search_path = '' as $hook$
  select case when
    event #>> '{metadata,name}' = 'before-user-created'
    and event #> '{user,is_anonymous}' = 'false'::jsonb
    and event #>> '{user,app_metadata,provider}' = 'email'
    and event #> '{user,app_metadata,providers}' = '["email"]'::jsonb
    and jsonb_typeof(event #> '{user,email}') = 'string'
    and length(event #>> '{user,email}') <= 254
    and ((event #>> '{user,email}') collate "C") ~ '^[^[:space:][:cntrl:]@]+@[A-Za-z0-9-]+([.][A-Za-z0-9-]+)+$'
    and coalesce(event #>> '{user,phone}', '') = ''
    and (event #>> '{user,email_confirmed_at}') is null
    and (event #>> '{user,confirmed_at}') is null
  then '{}'::jsonb
  else aftercut_google_enrollment_internal.before_user_created(event)
  end;
$hook$;

revoke all on function aftercut_google_email_internal.before_user_created(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function aftercut_google_email_internal.before_user_created(jsonb) to supabase_auth_admin;
commit;
