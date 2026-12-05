/**
 * Twelve moons per calendar instead of eight (Eberron has twelve), for databases that ran
 * 2026-12-05_calendar_moons.sql before the change: `update_calendar_moons` only refuses more
 * than 12 now. Same definition as supabase/migrations/04_calendars.sql.
 * Safe to run more than once, in the SQL editor, after 2026-12-05_calendar_moons.sql.
 */
begin;

-- Replaces a calendar's moons in one go. `new_moons` lists them, in the order they are shown, as
-- { name, cycle, shift?, rounding?, color?, shadowColor?, hidden? }: the calendar's moons are all
-- deleted, then these inserted in that order (nothing else points to a moon, so ids need not
-- last). At most 12, with distinct names (trimmed, ignoring case). Runs as the caller: RLS decides
-- who may change the calendar.
-- The API checks the moons first (see models/Moon.ts).
create or replace function public.update_calendar_moons(
  target_calendar bigint,
  new_moons jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.calendars c where c.id = target_calendar for update;
  if not found then
    raise exception 'calendar_not_found' using errcode = 'P0002';
  end if;

  if jsonb_typeof(new_moons) is distinct from 'array'
    or jsonb_array_length(new_moons) > 12 then
    raise exception 'too_many_moons' using errcode = '22023';
  end if;

  if (select count(*) <> count(distinct lower(btrim(m ->> 'name')))
      from jsonb_array_elements(new_moons) as m) then
    raise exception 'same_moon_name' using errcode = '23505';
  end if;

  delete from public.calendar_moons moon where moon.calendar_id = target_calendar;

  insert into public.calendar_moons
    (name, cycle, shift, rounding, color, shadow_color, hidden, calendar_id)
  select
    btrim(m ->> 'name'),
    (m ->> 'cycle')::numeric,
    coalesce((m ->> 'shift')::int, 0),
    coalesce(m ->> 'rounding', 'round'),
    lower(coalesce(m ->> 'color', '#fefce8')),
    lower(coalesce(m ->> 'shadowColor', '#334155')),
    coalesce((m ->> 'hidden')::boolean, false),
    target_calendar
  from jsonb_array_elements(new_moons) with ordinality as n(m, ord)
  order by n.ord;
end
$$;

commit;
