-- DayFlow fase 3.1: campos opcionales en tareas, fecha límite, notas, tiempo real y subtareas.
-- Migración incremental: no modifica la migración inicial ya aplicada en local/remoto.

create or replace function dayflow_private.valid_subtasks(list jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare item jsonb; seen text[] := '{}';
begin
  if jsonb_typeof(list) <> 'array' or jsonb_array_length(list) > 50 then
    return false;
  end if;
  for item in select value from jsonb_array_elements(list) loop
    if jsonb_typeof(item) <> 'object'
      or jsonb_typeof(item->'id') is distinct from 'string'
      or length(item->>'id') not between 1 and 160
      or item->>'id' = any(seen)
      or jsonb_typeof(item->'title') is distinct from 'string'
      or length(item->>'title') > 140 or item->>'title' !~ '[^[:space:]]'
      or jsonb_typeof(item->'done') is distinct from 'boolean' then
      return false;
    end if;
    seen := array_append(seen, item->>'id');
  end loop;
  return true;
end $$;
revoke all on function dayflow_private.valid_subtasks(jsonb) from public, anon, authenticated;

create or replace function dayflow_private.valid_body(kind text, b jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(b) <> 'object' or octet_length(b::text) > 65536 then return false; end if;
  case kind
  when 'profiles' then return jsonb_typeof(b->'name') = 'string' and length(b->>'name') <= 100;
  when 'preferences' then return b->>'theme' in ('light','dark','system') and jsonb_typeof(b->'haptics') = 'boolean';
  when 'tasks' then return jsonb_typeof(b->'title') = 'string'
    and length(b->>'title') <= 140 and b->>'title' ~ '[^[:space:]]'
    and (not b ? 'taskVersion' or b->'taskVersion' = '2'::jsonb)
    and (not b ? 'originalDate' or (b->>'originalDate' ~ '^\d{4}-\d{2}-\d{2}$' and (b->>'originalDate')::date is not null))
    and (not b ? 'date' or (b->>'date' ~ '^\d{4}-\d{2}-\d{2}$' and (b->>'date')::date is not null))
    and (not b ? 'dueDate' or (b->>'dueDate' ~ '^\d{4}-\d{2}-\d{2}$' and (b->>'dueDate')::date is not null))
    and (not b ? 'minutes' or (
      jsonb_typeof(b->'minutes') = 'number'
      and (b->>'minutes')::numeric between 1 and 720
      and (b->>'minutes')::numeric = trunc((b->>'minutes')::numeric)
    ))
    and (not b ? 'actualMinutes' or (
      jsonb_typeof(b->'actualMinutes') = 'number'
      and (b->>'actualMinutes')::numeric between 0 and 1440
      and (b->>'actualMinutes')::numeric = trunc((b->>'actualMinutes')::numeric)
    ))
    and (not b ? 'category' or b->>'category' in ('Personal','Estudios','Trabajo','Bienestar'))
    and jsonb_typeof(b->'required') = 'boolean'
    and jsonb_typeof(b->'priority') = 'boolean'
    and (not (b->>'priority')::boolean or (b ? 'date' and b->>'date' is not null))
    and (not b ? 'notes' or (jsonb_typeof(b->'notes') = 'string' and length(b->>'notes') <= 2000))
    and (not b ? 'subtasks' or dayflow_private.valid_subtasks(b->'subtasks'))
    and (not b ? 'completedAt' or (b->>'completedAt')::timestamptz is not null)
    and (not b ? 'demo' or jsonb_typeof(b->'demo') = 'boolean');
  when 'events' then return length(b->>'title') between 1 and 100 and (b->>'date')::date is not null
    and (b->>'time') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and (b->>'duration')::numeric between 5 and 1440;
  when 'sessions' then return (b->>'date')::date is not null and (b->>'minutes')::numeric between 1 and 240;
  when 'workouts' then return (b->>'date')::date is not null;
  when 'routines' then return (b->>'weekday')::integer between 0 and 6 and length(b->>'title') between 1 and 100 and jsonb_typeof(b->'exercises') = 'array';
  else return false;
  end case;
exception when others then return false;
end $$;

create index if not exists df_tasks_due on public.df_tasks(owner_id, (body->>'dueDate'))
  where not deleted and body ? 'dueDate';
