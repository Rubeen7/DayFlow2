-- DayFlow: per-record optimistic concurrency. No app-wide remote document.
create schema if not exists dayflow_private;
revoke all on schema dayflow_private from public, anon;
grant usage on schema dayflow_private to authenticated;

create function dayflow_private.valid_body(kind text, b jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(b) <> 'object' or octet_length(b::text) > 65536 then return false; end if;
  case kind
  when 'profiles' then return jsonb_typeof(b->'name') = 'string' and length(b->>'name') <= 100;
  when 'preferences' then return b->>'theme' in ('light','dark','system') and jsonb_typeof(b->'haptics') = 'boolean';
  when 'tasks' then return length(b->>'title') between 1 and 140
    and (b->>'date')::date is not null and (b->>'minutes')::numeric between 1 and 720
    and b->>'category' in ('Personal','Estudios','Trabajo','Bienestar')
    and jsonb_typeof(b->'required') = 'boolean' and jsonb_typeof(b->'priority') = 'boolean'
    and (not b ? 'completedAt' or (b->>'completedAt')::timestamptz is not null);
  when 'events' then return length(b->>'title') between 1 and 100 and (b->>'date')::date is not null
    and (b->>'time') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and (b->>'duration')::numeric between 5 and 1440;
  when 'sessions' then return (b->>'date')::date is not null and (b->>'minutes')::numeric between 1 and 240;
  when 'workouts' then return (b->>'date')::date is not null;
  when 'routines' then return (b->>'weekday')::integer between 0 and 6 and length(b->>'title') between 1 and 100 and jsonb_typeof(b->'exercises') = 'array';
  else return false;
  end case;
exception when others then return false;
end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','preferences','tasks','events','sessions','workouts','routines'] loop
    execute format('create table public.df_%I (
      owner_id uuid not null references auth.users(id) on delete cascade,
      id text not null check(length(id) between 1 and 160),
      body jsonb not null,
      version bigint not null default 1 check(version > 0),
      deleted boolean not null default false,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      primary key(owner_id,id),
      check(dayflow_private.valid_body(%L, body) is true)
    )', t, t);
    execute format('alter table public.df_%I enable row level security', t);
    execute format('create policy owner_read on public.df_%I for select to authenticated using ((select auth.uid()) = owner_id)', t);
    execute format('create policy owner_insert on public.df_%I for insert to authenticated with check ((select auth.uid()) = owner_id)', t);
    execute format('create policy owner_update on public.df_%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format('create policy owner_delete on public.df_%I for delete to authenticated using ((select auth.uid()) = owner_id)', t);
    execute format('revoke all on public.df_%I from public, anon, authenticated', t);
    -- Writes only through the checked, atomic command below; no REST bypass of version checks.
    execute format('grant select on public.df_%I to authenticated', t);
  end loop;
end $$;
create index df_tasks_plan on public.df_tasks(owner_id, (body->>'date')) where not deleted;
create index df_events_plan on public.df_events(owner_id, (body->>'date')) where not deleted;
create index df_sessions_date on public.df_sessions(owner_id, (body->>'date')) where not deleted;
create unique index df_workouts_day on public.df_workouts(owner_id, (body->>'date'));
alter table public.df_profiles add constraint singleton_profile check(id = 'self');
alter table public.df_preferences add constraint singleton_preferences check(id = 'self');

create table dayflow_private.receipts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  request jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key(owner_id,operation_id)
);
alter table dayflow_private.receipts enable row level security;
revoke all on dayflow_private.receipts from public, anon, authenticated;

-- Definer is deliberately confined to a non-exposed schema: owns atomic CAS and receipts.
-- Ownership comes exclusively from the verified JWT, never from a client parameter.
create function dayflow_private.apply_change(kind text, record_id text, operation_id uuid,
  expected_version bigint, content jsonb, is_deleted boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); old_row jsonb; result jsonb; req jsonb; receipt record;
begin
  if uid is null then raise insufficient_privilege using message = 'Authentication required'; end if;
  if kind not in ('profiles','preferences','tasks','events','sessions','workouts','routines')
    or record_id is null or operation_id is null or expected_version < 0 or expected_version is null
    or is_deleted is null then raise exception 'Invalid command'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  req := jsonb_build_array(kind,record_id,expected_version,content,is_deleted);
  select * into receipt from dayflow_private.receipts r where r.owner_id=uid and r.operation_id=apply_change.operation_id;
  if found then
    if receipt.request <> req then raise exception 'Operation identifier reused'; end if;
    return receipt.result;
  end if;
  execute format('select to_jsonb(t) from public.df_%I t where owner_id=$1 and id=$2',kind) into old_row using uid,record_id;
  if coalesce((old_row->>'version')::bigint,0) <> expected_version then
    return jsonb_build_object('status','conflict','record',old_row);
  end if;
  if kind = 'workouts' and record_id <> content->>'date' then raise exception 'Invalid workout identifier'; end if;
  if kind = 'tasks' and not is_deleted and (content->>'priority')::boolean and
    (select count(*) from public.df_tasks where owner_id=uid and id<>record_id and not deleted
      and body->>'date'=content->>'date' and (body->>'priority')::boolean) >= 3
    then raise exception 'Maximum three priorities per day'; end if;
  if old_row is null then
    execute format('insert into public.df_%I(owner_id,id,body,deleted) values($1,$2,$3,$4) returning to_jsonb(df_%I)',kind,kind)
      into result using uid,record_id,content,is_deleted;
  else
    execute format('update public.df_%I set body=$3,deleted=$4,version=version+1,updated_at=now() where owner_id=$1 and id=$2 returning to_jsonb(df_%I)',kind,kind)
      into result using uid,record_id,content,is_deleted;
  end if;
  result := jsonb_build_object('status','ok','record',result);
  insert into dayflow_private.receipts values(uid,operation_id,req,result,now());
  return result;
end $$;
revoke all on function dayflow_private.apply_change(text,text,uuid,bigint,jsonb,boolean) from public, anon;
grant execute on function dayflow_private.apply_change(text,text,uuid,bigint,jsonb,boolean) to authenticated;
create function public.df_apply_change(kind text, record_id text, operation_id uuid,
  expected_version bigint, content jsonb, is_deleted boolean) returns jsonb
language sql security invoker set search_path = '' as $$
  select dayflow_private.apply_change(kind,record_id,operation_id,expected_version,content,is_deleted);
$$;
revoke all on function public.df_apply_change(text,text,uuid,bigint,jsonb,boolean) from public, anon;
grant execute on function public.df_apply_change(text,text,uuid,bigint,jsonb,boolean) to authenticated;

-- XP is derived, never a writable personal score.
create view public.df_progress with (security_invoker = true) as
  select auth.uid() as owner_id,
    (select count(*)*20 from public.df_tasks where not deleted and body ? 'completedAt') +
    (select count(*)*40 from public.df_workouts where not deleted) +
    (select count(*)*10 from public.df_sessions where not deleted) as xp;
revoke all on public.df_progress from public, anon;
grant select on public.df_progress to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('dayflow-private','dayflow-private',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
create policy dayflow_files_read on storage.objects for select to authenticated
  using(bucket_id='dayflow-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy dayflow_files_insert on storage.objects for insert to authenticated
  with check(bucket_id='dayflow-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy dayflow_files_update on storage.objects for update to authenticated
  using(bucket_id='dayflow-private' and (storage.foldername(name))[1]=(select auth.uid())::text)
  with check(bucket_id='dayflow-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy dayflow_files_delete on storage.objects for delete to authenticated
  using(bucket_id='dayflow-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
