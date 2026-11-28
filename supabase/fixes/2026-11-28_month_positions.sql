/**
 * ONE-OFF DATA FIX, for databases created before 2026-11-28. Run once, in the SQL editor.
 * NOT idempotent: running it twice shifts "today" again on app-created calendars.
 *
 * Month `position` had two numbering schemes: 1, 2, 3… (seed, hand-written data) and 0, 1, 2…
 * (calendars created through the app). Dates use the month's index in the year (0 = first month),
 * and the calendar creation form saved "today" with a 1-based month by mistake.
 *
 * 1. Calendars created through the app (their months start at position 0) got "today" saved with
 *    month = index + 1 whenever a month was picked (an untouched form keeps month 0): subtract 1.
 * 2. Renumber every calendar's months 0, 1, 2… in their current order.
 */
begin;

-- 1. Repair "today" on app-created calendars
update public.calendars c
set today = jsonb_set(c.today::jsonb, '{month}', to_jsonb((c.today ->> 'month')::int - 1))::json
where (c.today ->> 'month')::int >= 1
  and (select min(m.position) from public.calendar_months m where m.calendar_id = c.id) = 0;

-- 2. Renumber month positions from 0, keeping their order
update public.calendar_months m
set position = ordered.index
from (
  select id, row_number() over (partition by calendar_id order by position, id) - 1 as index
  from public.calendar_months
) ordered
where m.id = ordered.id
  and m.position <> ordered.index;

commit;
