/**
 * Eras, for databases created before 2026-12-03: the `eras` column on calendars and its check,
 * and the `orphaned` flag on events. Same definitions as supabase/migrations/04_calendars.sql and
 * 05_calendar_events.sql. Existing calendars get no eras, and existing events are not orphaned.
 * Safe to run more than once, in the SQL editor, after 2026-12-03_season_start_day.sql.
 *
 * Also adds the `new_eras` parameter to `update_calendar_months`: without it, stored eras follow
 * their months, and a month one of them is in cannot be deleted (`month_has_era`).
 */
begin;

alter table public.calendars add column if not exists eras jsonb not null default '[]';
comment on column public.calendars.eras is
  'Eras: up to 50 { name, acronym, start, end?, resetYears, endsYear }, start and end being dates { day, month, year } (month: an index in calendar order, year: the plain year), end included and missing for an era still going on (the last one only). resetYears: the era counts its years from 1. endsYear: the days after its end, that year, never happen. Eras never overlap and have distinct acronyms. Dates keep plain years: eras only change how years are shown. Empty: plain years only.';

-- Shape of a date in an era: an object { day, month, year } of whole numbers, day from 1 and
-- month from 0 (whether the calendar has that day is checked by the API).
-- CASE keeps the casts behind the type checks: a malformed date fails the check instead of erroring.
create or replace function public.is_valid_era_date(d jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(d) is distinct from 'object' then false
    when exists (
      select 1 from jsonb_object_keys(d) as key where key not in ('day', 'month', 'year')
    ) then false
    when jsonb_typeof(d -> 'day') is distinct from 'number'
      or jsonb_typeof(d -> 'month') is distinct from 'number'
      or jsonb_typeof(d -> 'year') is distinct from 'number' then false
    when (d ->> 'day')::numeric % 1 <> 0
      or (d ->> 'month')::numeric % 1 <> 0
      or (d ->> 'year')::numeric % 1 <> 0 then false
    when (d ->> 'day')::numeric < 1 or (d ->> 'month')::numeric < 0 then false
    else true
  end
$$;

-- Shape of a calendar's eras: at most 50 objects { name, acronym, start, end?, resetYears,
-- endsYear }, a non-blank name of at most 64 characters, a non-blank acronym of at most 8 (no two
-- the same, ignoring case and spaces around), valid dates, booleans, and an end when the era ends
-- its year early. Dates compare as [year, month, day]: an era ends on or after its start, no two
-- eras overlap (an era without an end overlaps any later one), and none starts on a day an era
-- ending its year early removes. Whether the calendar has those days is checked by the API, as
-- for seasons.
-- CASE keeps each test behind the type checks before it: malformed eras fail the check instead of erroring.
create or replace function public.is_valid_eras(eras jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(eras) <> 'array' then false
    when jsonb_array_length(eras) > 50 then false
    when exists (
      select 1 from jsonb_array_elements(eras) as era
      where case
        when jsonb_typeof(era) <> 'object' then true
        when exists (
          select 1 from jsonb_object_keys(era) as key
          where key not in ('name', 'acronym', 'start', 'end', 'resetYears', 'endsYear')
        ) then true
        when jsonb_typeof(era -> 'name') is distinct from 'string'
          or jsonb_typeof(era -> 'acronym') is distinct from 'string' then true
        when (era ->> 'name') !~ '\S' or char_length(era ->> 'name') > 64 then true
        when (era ->> 'acronym') !~ '\S' or char_length(era ->> 'acronym') > 8 then true
        when not public.is_valid_era_date(era -> 'start') then true
        when era ? 'end' and not public.is_valid_era_date(era -> 'end') then true
        when jsonb_typeof(era -> 'resetYears') is distinct from 'boolean'
          or jsonb_typeof(era -> 'endsYear') is distinct from 'boolean' then true
        when (era ->> 'endsYear')::boolean and not era ? 'end' then true
        else false
      end
    ) then false
    when (
      select count(distinct lower(btrim(era ->> 'acronym'))) from jsonb_array_elements(eras) as era
    ) <> jsonb_array_length(eras) then false
    when exists (
      with spans as (
        select
          e.ord,
          array[
            (e.era -> 'start' ->> 'year')::numeric,
            (e.era -> 'start' ->> 'month')::numeric,
            (e.era -> 'start' ->> 'day')::numeric
          ] as first_day,
          case when e.era ? 'end' then array[
            (e.era -> 'end' ->> 'year')::numeric,
            (e.era -> 'end' ->> 'month')::numeric,
            (e.era -> 'end' ->> 'day')::numeric
          ] end as last_day,
          (e.era ->> 'endsYear')::boolean as ends_year
        from jsonb_array_elements(eras) with ordinality as e(era, ord)
      )
      -- Ends before it starts
      select 1 from spans a where a.last_day < a.first_day
      union all
      -- Starts during an earlier era (or on the same day as another)
      select 1 from spans a join spans b on a.ord <> b.ord
      where a.first_day <= b.first_day and (a.last_day is null or b.first_day <= a.last_day)
      union all
      -- Starts after an era ending its year early, that year
      select 1 from spans a join spans b on a.ord <> b.ord
      where a.ends_year and b.first_day[1] = a.last_day[1] and b.first_day > a.last_day
    ) then false
    else true
  end
$$;

alter table public.calendars drop constraint if exists calendars_eras_check;
alter table public.calendars
  add constraint calendars_eras_check
  check (public.is_valid_eras(eras));

alter table public.calendar_events add column if not exists orphaned boolean not null default false;
comment on column public.calendar_events.orphaned is
  'Whether the event''s dates no longer exist in its calendar (on days an era ending its year early removes, or a leap day its rule no longer gives). Kept up to date by the API whenever the calendar''s months, leap rules or eras change; orphaned events are kept, not shown.';

-- Calendar months and the events dated in them
-- Replaces a calendar's months, leap rules, seasons and eras in one go. `new_months` lists the months in
-- calendar order, as { id?, name, days, kind, in_week }: months with an id are kept (renamed,
-- resized, moved), months without one are added, and the calendar's other months are deleted.
-- Positions are renumbered from 0. Event dates (start, end, repeat end) follow their month when
-- it moves; a month an event date is in cannot be deleted. `new_leap_rules` point to months by
-- their new index, and so does `new_today` when given; without it, today follows its month, and
-- the month it is in cannot be deleted. `new_seasons` point to months by their new index too;
-- without them, the seasons are left as they are (the API always sends them, moved along with
-- their months). `new_eras` date their start and end in the new months; without them, the stored
-- eras' dates follow their months, and a month one of them is in cannot be deleted. Runs as the
-- caller: RLS decides who may change the calendar.
-- The API checks the months, rules, seasons and eras against each other first (see
-- server/utils/calendarMonths.ts).
-- The previous version had no `new_eras` parameter
drop function if exists public.update_calendar_months(bigint, jsonb, jsonb, json, jsonb);
create or replace function public.update_calendar_months(
  target_calendar bigint,
  new_months jsonb,
  new_leap_rules jsonb,
  new_today json default null,
  new_seasons jsonb default null,
  new_eras jsonb default null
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

  if new_eras is null and exists (
    select 1
    from public.calendars c
    cross join lateral jsonb_array_elements(c.eras) as era
    where c.id = target_calendar
      and (
        era -> 'start' ->> 'month' = any(removed)
        or era -> 'end' ->> 'month' = any(removed)
      )
  ) then
    raise exception 'month_has_era' using errcode = '23503';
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
    eras = coalesce(new_eras, (
      select coalesce(jsonb_agg(
        case
          when moved_start.era ? 'end' and moved ? (moved_start.era -> 'end' ->> 'month')
            then jsonb_set(moved_start.era, '{end,month}', moved -> (moved_start.era -> 'end' ->> 'month'))
          else moved_start.era
        end
        order by stored.ord
      ), '[]'::jsonb)
      from jsonb_array_elements(c.eras) with ordinality as stored(era, ord)
      cross join lateral (
        select case
          when moved ? (stored.era -> 'start' ->> 'month')
            then jsonb_set(stored.era, '{start,month}', moved -> (stored.era -> 'start' ->> 'month'))
          else stored.era
        end as era
      ) as moved_start
    )),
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
