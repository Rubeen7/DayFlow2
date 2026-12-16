-- Fase 3.3, incremental sobre 3.1. No genera apariciones ni reescribe tareas.
create function dayflow_private.valid_series(b jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare s jsonb := b->'schedule'; t jsonb := b->'template'; days jsonb := s->'weekdays';
begin
  if jsonb_typeof(b) is distinct from 'object' or octet_length(b::text) > 65536
    or b->'version' is distinct from '1'::jsonb or (b->>'status' in ('active','paused','cancelled')) is not true
    or jsonb_typeof(s) is distinct from 'object' or jsonb_typeof(t) is distinct from 'object'
    or t - array['title','category','minutes','required','priority','notes','subtasks'] <> '{}'::jsonb
    or dayflow_private.valid_body('tasks',t || '{"date":"2000-01-01"}'::jsonb) is not true
    or exists (select 1 from jsonb_array_elements(t->'subtasks') item where item->'done' <> 'false'::jsonb)
    or (s->>'start' ~ '^\d{4}-\d{2}-\d{2}$' and (s->>'start')::date is not null) is not true
    or (s ? 'end' and (s->>'end' ~ '^\d{4}-\d{2}-\d{2}$' and (s->>'end')::date >= (s->>'start')::date) is not true)
  then return false; end if;
  case s->>'frequency'
    when 'daily' then return true;
    when 'weekly' then return jsonb_typeof(days) = 'array' and jsonb_array_length(days) between 1 and 7
      and (select count(distinct value) from jsonb_array_elements(days)) = jsonb_array_length(days)
      and days <@ '[0,1,2,3,4,5,6]'::jsonb;
    when 'monthly' then return jsonb_typeof(s->'monthDay')='number'
      and (s->>'monthDay')::numeric between 1 and 31
      and (s->>'monthDay')::numeric = trunc((s->>'monthDay')::numeric);
    else return false;
  end case;
exception when others then return false;
end $$;
revoke all on function dayflow_private.valid_series(jsonb) from public, anon, authenticated;

create table public.df_series (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check(id ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'),
  body jsonb not null check(dayflow_private.valid_series(body) is true),
  version bigint not null default 1 check(version > 0),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(owner_id,id)
);
alter table public.df_series add constraint df_series_change_date check (
  not (body ? 'changedOn') or ((body->>'changedOn') ~ '^\d{4}-\d{2}-\d{2}$'
    and (body->>'changedOn')::date is not null) is true
);
alter table public.df_series enable row level security;
revoke all on public.df_series from public, anon, authenticated;
grant select on public.df_series to authenticated;
create policy owner_read on public.df_series for select to authenticated using ((select auth.uid()) = owner_id);

-- Conservar el validador 3.1 para todos los campos comunes y los registros anteriores.
create function dayflow_private.valid_task_33(record_id text, b jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when b ? 'seriesId' then
    b->'taskVersion' = '3'::jsonb
    and b->>'seriesId' ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
    and record_id = 'repeat:' || (b->>'seriesId') || ':' || (b->>'date')
    and (not b ? 'generated' or (b->'generated' = 'true'::jsonb
      and not b ?| array['completedAt','actualMinutes']
      and not jsonb_path_exists(b, '$.subtasks[*] ? (@.done == true)')))
    and dayflow_private.valid_body('tasks',b - 'taskVersion')
  else not b ? 'generated' and record_id !~ '^repeat:[0-9a-f-]{36}:\d{4}-\d{2}-\d{2}$'
    and dayflow_private.valid_body('tasks',b)
  end
$$;
revoke all on function dayflow_private.valid_task_33(text,jsonb) from public, anon, authenticated;
alter table public.df_tasks
  drop constraint df_tasks_body_check,
  add constraint df_tasks_body_check check(dayflow_private.valid_task_33(id,body) is true);

-- Misma firma, CAS y recibos que en 2.5. No se expone una nueva RPC.
create or replace function dayflow_private.apply_change(kind text, record_id text, operation_id uuid,
  expected_version bigint, content jsonb, is_deleted boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); old_row jsonb; result jsonb; req jsonb; receipt record;
begin
  if uid is null then raise insufficient_privilege using message = 'Authentication required'; end if;
  if kind not in ('profiles','preferences','tasks','events','sessions','workouts','routines','series')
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
  if kind = 'tasks' and content ? 'seriesId' and not exists (
    select 1 from public.df_series where owner_id=uid and id=content->>'seriesId'
  ) then raise exception 'Unknown series'; end if;
  if kind = 'tasks' and not is_deleted and (content->>'priority')::boolean and
    (select count(*) from public.df_tasks where owner_id=uid and id<>record_id and not deleted
      and body->>'date'=content->>'date' and (body->>'priority')::boolean) >= 3
  then
    -- Dentro del mismo bloqueo por cuenta; el recibo guarda el resultado efectivo.
    if content ? 'seriesId' then
      content := jsonb_set(content,'{priority}','false'::jsonb);
    else
      raise exception 'Maximum three priorities per day';
    end if;
  end if;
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
