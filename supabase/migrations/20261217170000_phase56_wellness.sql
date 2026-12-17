-- Fases 5 y 6. Solo objetos nuevos y ampliación de la lista permitida de la RPC.
create function dayflow_private.valid_wellness(rid text, b jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  k text := b->>'kind';
  d text := b->>'date';
  f text;
  clock_pattern text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
begin
  if jsonb_typeof(b) <> 'object' or octet_length(b::text)>65536 or b ? 'id'
    or b <> jsonb_strip_nulls(b) then return false; end if;
  if k in ('morning','night','sleep','concern','journal') then
    if d is null or d !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or d::date is null then return false; end if;
  end if;
  if k in ('morning','night','sleep') then
    if rid <> k||':'||d then return false; end if;
  elsif k in ('concern','journal','quote') then
    if rid !~ ('^'||k||':[a-zA-Z0-9_-]{1,100}$') then return false; end if;
  elsif rid<>k then return false;
  end if;
  foreach f in array array['text','reflection'] loop
    if b ? f and (jsonb_typeof(b->f)<>'string' or length(b->>f)>10000) then return false; end if;
  end loop;
  if k in ('morning','night') then
    if b ? 'skipped' then return b->'skipped'='true'::jsonb and b-array['kind','date','skipped']='{}'::jsonb; end if;
    foreach f in array array['energy','mood','stress','sadness'] loop
      if b ? f and not ('[1,2,3,4,5]'::jsonb @> jsonb_build_array(b->f)) then return false; end if;
    end loop;
    if k='morning' then return b-array['kind','date','energy']='{}'::jsonb; end if;
    return b-array['kind','date','energy','mood','stress','sadness','reflection']='{}'::jsonb;
  elsif k='sleep' then
    return jsonb_typeof(b->'hours')='number' and (b->>'hours')::numeric between 0 and 24
      and b-array['kind','date','hours']='{}'::jsonb;
  elsif k='journal' then
    return length(trim(b->>'text'))>0 and b-array['kind','date','text']='{}'::jsonb;
  elsif k='concern' then
    return length(trim(b->>'text'))>0 and jsonb_typeof(b->'resolved')='boolean'
      and (not b ? 'review' or (b->>'review' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and (b->>'review')::date is not null))
      and (not b ? 'taskId' or (jsonb_typeof(b->'taskId')='string' and b->>'taskId' ~ '^[a-zA-Z0-9_-]{1,100}$'))
      and b-array['kind','date','text','resolved','review','taskId']='{}'::jsonb;
  elsif k='quote' then
    return length(b->>'text')<=500 and jsonb_typeof(b->'favorite')='boolean'
      and (case when b ? 'hidden' then b->'hidden'='true'::jsonb else length(trim(b->>'text'))>0 end)
      and b-array['kind','text','favorite','hidden']='{}'::jsonb;
  elsif k in ('vision','avoid') then
    return b ? 'text' and b-array['kind','text']='{}'::jsonb;
  elsif k='rotation' then
    return jsonb_typeof(b->'daily')='boolean' and (not b ? 'pinned' or b->>'pinned' ~ '^quote:[a-zA-Z0-9_-]{1,100}$')
      and b-array['kind','daily','pinned']='{}'::jsonb;
  elsif k='reminders' then
    return b->>'morning' ~ clock_pattern and b->>'night' ~ clock_pattern
      and (not b ? 'bedtime' or b->>'bedtime' ~ clock_pattern)
      and jsonb_typeof(b->'morningOn')='boolean' and jsonb_typeof(b->'nightOn')='boolean'
      and b-array['kind','morning','night','morningOn','nightOn','bedtime']='{}'::jsonb;
  end if;
  return false;
exception when others then return false;
end $$;
revoke all on function dayflow_private.valid_wellness(text,jsonb) from public, anon, authenticated;

create table public.df_wellness (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  body jsonb not null check (dayflow_private.valid_wellness(id,body) is true),
  version bigint not null default 1 check(version>0),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(owner_id,id)
);
alter table public.df_wellness enable row level security;
revoke all on public.df_wellness from public, anon, authenticated;
grant select on public.df_wellness to authenticated;
create policy owner_read on public.df_wellness for select to authenticated using ((select auth.uid())=owner_id);

-- Conserva el bloqueo, los recibos y la comparación de versiones de la fase 4.
create or replace function dayflow_private.apply_change(kind text, record_id text, operation_id uuid,
  expected_version bigint, content jsonb, is_deleted boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); old_row jsonb; result jsonb; req jsonb; receipt record;
begin
  if uid is null then raise insufficient_privilege using message = 'Authentication required'; end if;
  if kind not in ('profiles','preferences','tasks','events','sessions','workouts','routines','series','weights','photos','wellness')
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
  -- Los bytes se suben antes de publicar su referencia. La baja no requiere el archivo.
  if kind='photos' and not is_deleted and not exists (
    select 1 from storage.objects where bucket_id='dayflow-private'
    and name=uid::text||'/gym/'||(content->>'file') and metadata->>'mimetype'='image/jpeg'
  ) then raise exception 'Missing private photograph'; end if;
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
