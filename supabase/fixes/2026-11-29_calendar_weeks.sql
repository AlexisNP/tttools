/**
 * Calendar weeks, for databases created before 2026-11-29: the `weekdays` and `week_start`
 * columns on calendars and their check. Same definitions as supabase/migrations/04_calendars.sql.
 * Existing calendars get no weeks. Safe to run more than once, in the SQL editor.
 */
begin;

alter table public.calendars add column if not exists weekdays jsonb not null default '[]';
alter table public.calendars add column if not exists week_start int not null default 0;
comment on column public.calendars.weekdays is
  'Names of the days of the week, in order: 2-14 non-blank strings of at most 64 characters. Empty: the calendar has no weeks.';
comment on column public.calendars.week_start is
  'Index in weekdays of the weekday that day 1 of the first month of year 0 falls on. 0 without weeks.';

-- Shape of a calendar's weeks.
-- CASE keeps jsonb_array_length behind the type check: a malformed list fails the check instead of erroring.
create or replace function public.is_valid_calendar_weeks(weekdays jsonb, week_start int)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(weekdays) <> 'array' then false
    when jsonb_array_length(weekdays) = 1 or jsonb_array_length(weekdays) > 14 then false
    when exists (
      select 1 from jsonb_array_elements(weekdays) as day
      where jsonb_typeof(day) <> 'string'
        or (day #>> '{}') !~ '\S'
        or char_length(day #>> '{}') > 64
    ) then false
    when week_start < 0 or week_start >= greatest(1, jsonb_array_length(weekdays)) then false
    else true
  end
$$;

alter table public.calendars drop constraint if exists calendars_weeks_check;
alter table public.calendars
  add constraint calendars_weeks_check
  check (public.is_valid_calendar_weeks(weekdays, week_start));

commit;
