/**
 * Repeated events, for databases created before 2026-11-29: the `repeat` column on
 * calendar_events and its check. Same definitions as supabase/migrations/05_calendar_events.sql.
 * Safe to run more than once, in the SQL editor.
 */
begin;

alter table public.calendar_events add column if not exists repeat jsonb;
comment on column public.calendar_events.repeat is
  'How the event repeats: {"unit": "day" | "month" | "year", "every": 1-1000, "until"?: date, "count"?: 1-1000}. Null: it does not.';

-- Shape of a repeat rule (dates inside are checked against the calendar by the API).
-- CASE keeps the casts behind the type checks: a malformed rule fails the check instead of erroring.
create or replace function public.is_valid_event_repeat(r jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when r is null then true
    when jsonb_typeof(r) <> 'object' then false
    when coalesce(r ->> 'unit', '') not in ('day', 'month', 'year') then false
    when jsonb_typeof(r -> 'every') is distinct from 'number' then false
    when (r ->> 'every')::numeric % 1 <> 0
      or (r ->> 'every')::numeric not between 1 and 1000 then false
    when coalesce(jsonb_typeof(r -> 'count'), 'null') not in ('null', 'number') then false
    when jsonb_typeof(r -> 'count') = 'number'
      and ((r ->> 'count')::numeric % 1 <> 0
        or (r ->> 'count')::numeric not between 1 and 1000) then false
    when coalesce(jsonb_typeof(r -> 'until'), 'null') not in ('null', 'object') then false
    when jsonb_typeof(r -> 'until') = 'object'
      and (
        jsonb_typeof(r -> 'until' -> 'day') is distinct from 'number'
        or jsonb_typeof(r -> 'until' -> 'month') is distinct from 'number'
        or jsonb_typeof(r -> 'until' -> 'year') is distinct from 'number'
      ) then false
    -- Ends on a date or after a number of times, not both
    when jsonb_typeof(r -> 'until') = 'object' and jsonb_typeof(r -> 'count') = 'number' then false
    else true
  end
$$;

alter table public.calendar_events drop constraint if exists calendar_events_repeat_check;
alter table public.calendar_events
  add constraint calendar_events_repeat_check
  check (public.is_valid_event_repeat(repeat));

commit;
