-- Fase 4. No modifica filas de rutinas, entrenamientos ni políticas de Storage.
do $$
declare t text;
begin
  foreach t in array array['weights','photos'] loop
    execute format('create table public.df_%I (
      owner_id uuid not null references auth.users(id) on delete cascade,
      id text not null check(length(id) between 1 and 160),
      body jsonb not null check(jsonb_typeof(body)=''object'' and octet_length(body::text)<=2048),
      version bigint not null default 1 check(version>0),
      deleted boolean not null default false,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      primary key(owner_id,id)
    )',t);
    execute format('alter table public.df_%I enable row level security',t);
    execute format('revoke all on public.df_%I from public, anon, authenticated',t);
    execute format('grant select on public.df_%I to authenticated',t);
    execute format('create policy owner_read on public.df_%I for select to authenticated using ((select auth.uid())=owner_id)',t);
  end loop;
end $$;
alter table public.df_weights add constraint valid_weight check ((
  body->'gymVersion'='1'::jsonb and jsonb_typeof(body->'kg')='number'
  and (body->>'kg')::numeric>0 and (body->>'kg')::numeric<=1000
  and body->>'date' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and (body->>'date')::date is not null
  and body - array['gymVersion','kg','date']='{}'::jsonb
) is true);
alter table public.df_photos add constraint valid_photo check ((
  body->'gymVersion'='1'::jsonb and body->>'month' ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
  and body->>'view' in ('front','side','back')
  and id=(body->>'month')||':'||(body->>'view')
  and body->>'file' ~ '^[a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12}[.]jpg$'
  and body - array['gymVersion','month','view','file']='{}'::jsonb
) is true);
create unique index df_photo_file on public.df_photos(owner_id,(body->>'file')) where not deleted;

-- Mantiene el contrato, las comprobaciones y la idempotencia de 3.3.
create or replace function dayflow_private.apply_change(kind text, record_id text, operation_id uuid,
  expected_version bigint, content jsonb, is_deleted boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); old_row jsonb; result jsonb; req jsonb; receipt record;
begin
  if uid is null then raise insufficient_privilege using message = 'Authentication required'; end if;
  if kind not in ('profiles','preferences','tasks','events','sessions','workouts','routines','series','weights','photos')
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
