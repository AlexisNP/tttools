/**
 * Seasons, for databases created before 2026-12-02: the `seasons` column on calendars and its
 * check. Same definitions as supabase/migrations/04_calendars.sql. Existing calendars get no
 * seasons. Safe to run more than once, in the SQL editor, after 2026-11-30_calendar_leaps.sql.
 *
 * Also adds the `new_seasons` parameter to `update_calendar_months` (same definition as
 * supabase/migrations/05_calendar_events.sql).
 */
begin;

alter table public.calendars add column if not exists seasons jsonb not null default '[]';
comment on column public.calendars.seasons is
  'Seasons: up to 12 { name, month }, month being the index (in calendar order) of the month the season starts with, one season per month. A season lasts until the next one starts, past the end of the year if need be. Empty: no seasons.';

-- Shape of a calendar's seasons: at most 12 objects { name, month }, a non-blank name of at most
-- 64 characters and a whole month index (in calendar order), no two seasons starting with the
-- same month. Whether the months exist is checked by the API, as for leap rules.
-- CASE keeps each test behind the type checks before it: a malformed season fails the check instead of erroring.
create or replace function public.is_valid_seasons(seasons jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(seasons) <> 'array' then false
    when jsonb_array_length(seasons) > 12 then false
    when exists (
      select 1 from jsonb_array_elements(seasons) as season
      where case
        when jsonb_typeof(season) <> 'object' then true
        when exists (
          select 1 from jsonb_object_keys(season) as key
          where key not in ('name', 'month')
        ) then true
        when jsonb_typeof(season -> 'name') is distinct from 'string'
          or jsonb_typeof(season -> 'month') is distinct from 'number' then true
        when (season ->> 'name') !~ '\S' or char_length(season ->> 'name') > 64 then true
        when (season ->> 'month')::numeric % 1 <> 0 or (season ->> 'month')::numeric < 0 then true
        else false
      end
    ) then false
    when (
      select count(distinct (season ->> 'month')::numeric) from jsonb_array_elements(seasons) as season
    ) <> jsonb_array_length(seasons) then false
    else true
  end
$$;

alter table public.calendars drop constraint if exists calendars_seasons_check;
alter table public.calendars
  add constraint calendars_seasons_check
  check (public.is_valid_seasons(seasons));

-- Replaces a calendar's months, leap rules and seasons in one go. `new_months` lists the months in
-- calendar order, as { id?, name, days, kind, in_week }: months with an id are kept (renamed,
-- resized, moved), months without one are added, and the calendar's other months are deleted.
-- Positions are renumbered from 0. Event dates (start, end, repeat end) follow their month when
-- it moves; a month an event date is in cannot be deleted. `new_leap_rules` point to months by
-- their new index, and so does `new_today` when given; without it, today follows its month, and
-- the month it is in cannot be deleted. `new_seasons` point to months by their new index too;
-- without them, the seasons are left as they are (the API always sends them, moved along with
-- their months). Runs as the caller: RLS decides who may change the calendar.
-- The API checks the months, rules and seasons against each other first (see
-- server/utils/calendarMonths.ts).
-- The previous version had no `new_seasons` parameter
drop function if exists public.update_calendar_months(bigint, jsonb, jsonb, json);
create or replace function public.update_calendar_months(
  target_calendar bigint,
  new_months jsonb,
  new_leap_rules jsonb,
  new_today json default null,
  new_seasons jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  old_ids bigint[];
  kept_ids bigint[];
  -- Old index of each kept month (as text, like a date's month read with ->>) to its new index
  moved jsonb;
  removed text[];
begin
  perform 1 from public.calendars c where c.id = target_calendar for update;
  if not found then
    raise exception 'calendar_not_found' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(m.id order by m.position, m.id), '{}')
  into old_ids
  from public.calendar_months m
  where m.calendar_id = target_calendar;

  select coalesce(array_agg((m ->> 'id')::bigint), '{}')
  into kept_ids
  from jsonb_array_elements(new_months) as m
  where m ->> 'id' is not null;

  -- Kept months must be this calendar's, once each
  if not (kept_ids <@ old_ids)
    or cardinality(kept_ids) <> (select count(distinct id) from unnest(kept_ids) as id) then
    raise exception 'unknown_month' using errcode = '22023';
  end if;

  select coalesce(jsonb_object_agg((array_position(old_ids, (m.value ->> 'id')::bigint) - 1)::text, m.ordinality - 1), '{}')
  into moved
  from jsonb_array_elements(new_months) with ordinality as m
  where m.value ->> 'id' is not null;

  select coalesce(array_agg((o.index - 1)::text), '{}')
  into removed
  from unnest(old_ids) with ordinality as o(id, index)
  where not (o.id = any(kept_ids));

  if exists (
    select 1 from public.calendar_events e
    where e.calendar_id = target_calendar
      and (
        e.start_date ->> 'month' = any(removed)
        or e.end_date ->> 'month' = any(removed)
        or e.repeat -> 'until' ->> 'month' = any(removed)
      )
  ) then
    raise exception 'month_has_events' using errcode = '23503';
  end if;

  if new_today is null and exists (
    select 1 from public.calendars c
    where c.id = target_calendar and c.today ->> 'month' = any(removed)
  ) then
    raise exception 'month_has_today' using errcode = '23503';
  end if;

  -- Event dates follow their month, when any month moves
  if exists (select 1 from jsonb_each(moved) as kv where kv.key <> kv.value::text) then
    update public.calendar_events e set
      start_date = case
        when moved ? (e.start_date ->> 'month')
          then jsonb_set(e.start_date::jsonb, '{month}', moved -> (e.start_date ->> 'month'))::json
        else e.start_date
      end,
      end_date = case
        when moved ? (e.end_date ->> 'month')
          then jsonb_set(e.end_date::jsonb, '{month}', moved -> (e.end_date ->> 'month'))::json
        else e.end_date
      end,
      repeat = case
        when moved ? (e.repeat -> 'until' ->> 'month')
          then jsonb_set(e.repeat, '{until,month}', moved -> (e.repeat -> 'until' ->> 'month'))
        else e.repeat
      end
    where e.calendar_id = target_calendar;
  end if;

  delete from public.calendar_months m
  where m.calendar_id = target_calendar and not (m.id = any(kept_ids));

  update public.calendar_months m set
    name = n.value ->> 'name',
    days = (n.value ->> 'days')::int,
    kind = coalesce(n.value ->> 'kind', 'month'),
    in_week = coalesce((n.value ->> 'in_week')::boolean, true),
    position = n.ordinality - 1
  from jsonb_array_elements(new_months) with ordinality as n
  where m.id = (n.value ->> 'id')::bigint and m.calendar_id = target_calendar;

  insert into public.calendar_months (name, days, kind, in_week, position, calendar_id)
  select
    n.value ->> 'name',
    (n.value ->> 'days')::int,
    coalesce(n.value ->> 'kind', 'month'),
    coalesce((n.value ->> 'in_week')::boolean, true),
    n.ordinality - 1,
    target_calendar
  from jsonb_array_elements(new_months) with ordinality as n
  where n.value ->> 'id' is null;

  update public.calendars c set
    leap_rules = new_leap_rules,
    seasons = coalesce(new_seasons, c.seasons),
    today = case
      when new_today is not null then new_today
      when moved ? (c.today ->> 'month')
        then jsonb_set(c.today::jsonb, '{month}', moved -> (c.today ->> 'month'))::json
      else c.today
    end
  where c.id = target_calendar;
end
$$;

commit;
