alter table public.worlds add column main_calendar_id bigint;
comment on column public.worlds.main_calendar_id is
  'The calendar its GM chose as the main one, or null. Not a foreign key: a second link between worlds and calendars would make PostgREST refuse to embed one in the other. Read it through is_main(calendars), which falls back to the oldest calendar.';

grant update (main_calendar_id) on public.worlds to authenticated;

create or replace trigger handle_updated_at before update on public.worlds
  for each row
  when (
    old.main_calendar_id is not distinct from new.main_calendar_id
    or (to_jsonb(old) - 'main_calendar_id') is distinct from (to_jsonb(new) - 'main_calendar_id')
  )
  execute procedure extensions.moddatetime (updated_at);

create function private.main_calendar_id(target_world bigint)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select c.id
  from public.calendars c
  join public.worlds w on w.id = c.world_id
  where c.world_id = target_world
  order by (c.id = w.main_calendar_id) desc nulls last, c.id
  limit 1
$$;

create function public.is_main(public.calendars)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.main_calendar_id($1.world_id) = $1.id
$$;
