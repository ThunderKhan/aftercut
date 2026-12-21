-- Provision the SHA-256 digest of the server-only RPC secret separately.
create schema aftercut_hosted;
revoke all on schema aftercut_hosted from public, anon, authenticated;
create table aftercut_hosted.config(singleton boolean primary key check(singleton), digest bytea not null);
create table aftercut_hosted.keys (
  owner_id uuid references auth.users(id) on delete cascade,
  provider text check(provider in ('google','groq','openrouter')),
  version integer not null check(version > 0), envelope jsonb,
  primary key(owner_id,provider)
);
create table aftercut_hosted.forms (
  owner_id uuid references auth.users(id) on delete cascade, sid uuid,
  stamp text not null, expires timestamptz not null, tickets jsonb not null default '{}',
  primary key(owner_id,sid)
);
revoke all on all tables in schema aftercut_hosted from public, anon, authenticated;
alter table aftercut_hosted.keys enable row level security;
alter table aftercut_hosted.forms enable row level security;
alter table aftercut_hosted.config enable row level security;

create function public.aftercut_keys_v1(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  session_id uuid := (auth.jwt()->>'session_id')::uuid;
  secret text := current_setting('request.headers',true)::jsonb->>'x-aftercut-server';
  p text := args->>'provider';
  v int := (args->>'version')::int;
  k aftercut_hosted.keys;
  f aftercut_hosted.forms;
  ticket jsonb;
begin
  if uid is null or session_id is null or uid is distinct from (args->>'owner')::uuid
     or session_id is distinct from (args->>'session')::uuid
     or not exists(select from aftercut_hosted.config where digest=sha256(convert_to(secret,'UTF8'))) then
    raise insufficient_privilege;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('aftercut-hosted:'||uid,0));
  if op='status' then
    delete from aftercut_hosted.forms where owner_id=uid and expires<=now();
    insert into aftercut_hosted.forms(owner_id,sid,stamp,expires)
      values(uid,session_id,args->>'stamp',now()+interval '5 minutes')
      on conflict(owner_id,sid) do update set stamp=excluded.stamp,expires=excluded.expires,tickets='{}';
  end if;
  select * into f from aftercut_hosted.forms where owner_id=uid and sid=session_id
    and stamp=args->>'stamp' and expires>now();
  if not found then return null; end if;
  if op in ('status','metadata') then
    return (select coalesce(jsonb_agg(jsonb_build_object('account_id',owner_id,'provider',provider,
      'version',version,'removed',envelope is null,'key_version',envelope->>'key_version')),'[]')
      from aftercut_hosted.keys where owner_id=uid);
  end if;
  select * into k from aftercut_hosted.keys where owner_id=uid and provider=p;
  if k.version is distinct from v then return null; end if;
  if op='write' then
    insert into aftercut_hosted.keys values(uid,p,coalesce(v,0)+1,nullif(args->'envelope','null'::jsonb))
      on conflict(owner_id,provider) do update set version=excluded.version,envelope=excluded.envelope
      returning * into k;
    update aftercut_hosted.forms set tickets=tickets-p where owner_id=uid;
    return jsonb_build_object('account_id',uid,'provider',p,'version',k.version,
      'removed',k.envelope is null,'key_version',k.envelope->>'key_version');
  end if;
  if k.envelope is null then return null; end if;
  if op='check' then
    update aftercut_hosted.forms set tickets=tickets-p where owner_id=uid and sid=session_id;
    return k.envelope;
  elsif op='issue' then
    ticket := jsonb_build_object('model',args->>'model','version',v,'revision',args->>'revision',
      'until',now()+interval '60 seconds');
    update aftercut_hosted.forms set tickets=jsonb_set(tickets,array[p],ticket)
      where owner_id=uid and sid=session_id;
    return 'true'::jsonb;
  elsif op='consume' then
    ticket := f.tickets->p;
    if (ticket->>'until')::timestamptz>now() and ticket->>'model'=args->>'model'
       and (ticket->>'version')::int=v and ticket->>'revision'=args->>'revision' then
      update aftercut_hosted.forms set tickets=tickets-p where owner_id=uid and sid=session_id;
      return k.envelope;
    end if;
  end if;
  return null;
end $$;
revoke all on function public.aftercut_keys_v1(text,jsonb) from public, anon, authenticated;
grant execute on function public.aftercut_keys_v1(text,jsonb) to authenticated;
notify pgrst, 'reload schema';
