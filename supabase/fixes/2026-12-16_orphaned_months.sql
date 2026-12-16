/**
 * Orphaned months, for databases created before 2026-12-16: the `removed_months` column of
 * events and its check, and `update_calendar_months` keeping the events of a deleted month as
 * orphans (their dates there get month -1, the month's name goes in `removed_months`) instead of
 * refusing the deletion (`month_has_events`). Same definitions as
 * supabase/migrations/05_calendar_events.sql. Existing events have no deleted months.
 * Safe to run more than once, in the SQL editor, after 2026-12-09_world_banners.sql.
 */
begin;

alter table public.calendar_events add column if not exists removed_months jsonb;
comment on column public.calendar_events.orphaned is
  'Whether the event''s dates no longer exist in its calendar (in a deleted month, on days an era ending its year early removes, or a leap day its rule no longer gives). Kept up to date by the API whenever the calendar''s months, leap rules or eras change; orphaned events are kept, not shown.';
comment on column public.calendar_events.removed_months is
  'Names of the deleted months the event''s dates were in: {"startDate"?, "endDate"?, "repeatUntil"?}, each a month name. Those dates keep their day and year, and have month -1 (no month). Null when no date is in a deleted month; cleared when the event is moved.';

-- Shape of the names of deleted months an event's dates were in: null, or an object whose keys
-- are among startDate, endDate and repeatUntil, each a month name of 1 to 64 characters
create or replace function public.is_valid_removed_months(r jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when r is null then true
    when jsonb_typeof(r) <> 'object' then false
    when exists (
      select 1 from jsonb_each(r) as kv
      where kv.key not in ('startDate', 'endDate', 'repeatUntil')
        or jsonb_typeof(kv.value) <> 'string'
        or char_length(kv.value #>> '{}') not between 1 and 64
    ) then false
    else true
  end
$$;

alter table public.calendar_events drop constraint if exists calendar_events_removed_months_check;
alter table public.calendar_events
  add constraint calendar_events_removed_months_check
  check (public.is_valid_removed_months(removed_months));

-- Calendar months and the events dated in them
-- Replaces a calendar's months, leap rules, seasons and eras in one go. `new_months` lists the months in
-- calendar order, as { id?, name, days, kind, in_week }: months with an id are kept (renamed,
-- resized, moved), months without one are added, and the calendar's other months are deleted.
-- Positions are renumbered from 0. Event dates (start, end, repeat end) follow their month when
-- it moves. An event date in a deleted month keeps its day and year and gets month -1 (no month):
-- the event is kept, orphaned, with the month's name in `removed_months`. `new_leap_rules` point to months by
-- their new index, and so does `new_today` when given; without it, today follows its month, and
-- the month it is in cannot be deleted. `new_seasons` point to months by their new index too;
-- without them, the seasons are left as they are (the API always sends them, moved along with
-- their months). `new_eras` date their start and end in the new months; without them, the stored
-- eras' dates follow their months, and a month one of them is in cannot be deleted. Runs as the
-- caller: RLS decides who may change the calendar.
-- The API checks the months, rules, seasons and eras against each other first (see
-- server/utils/calendarMonths.ts).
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
  -- Old index of each deleted month (as text) to its name
  removed_names jsonb;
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

  select coalesce(jsonb_object_agg((o.index - 1)::text, m.name), '{}')
  into removed_names
  from unnest(old_ids) with ordinality as o(id, index)
  join public.calendar_months m on m.id = o.id
  where not (o.id = any(kept_ids));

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

  -- Events in a deleted month are kept, orphaned: each of their dates in it gets month -1 (no
  -- month), and the month's name is kept for the GM to see the old date. This runs before the
  -- dates follow their months: that update only rewrites the months it moves, so it leaves -1.
  update public.calendar_events e set
    start_date = case
      when e.start_date ->> 'month' = any(removed)
        then jsonb_set(e.start_date::jsonb, '{month}', '-1')::json
      else e.start_date
    end,
    end_date = case
      when e.end_date ->> 'month' = any(removed)
        then jsonb_set(e.end_date::jsonb, '{month}', '-1')::json
      else e.end_date
    end,
    repeat = case
      when e.repeat -> 'until' ->> 'month' = any(removed)
        then jsonb_set(e.repeat, '{until,month}', '-1')
      else e.repeat
    end,
    removed_months = coalesce(e.removed_months, '{}')
      || case
        when e.start_date ->> 'month' = any(removed)
          then jsonb_build_object('startDate', removed_names ->> (e.start_date ->> 'month'))
        else '{}'
      end
      || case
        when e.end_date ->> 'month' = any(removed)
          then jsonb_build_object('endDate', removed_names ->> (e.end_date ->> 'month'))
        else '{}'
      end
      || case
        when e.repeat -> 'until' ->> 'month' = any(removed)
          then jsonb_build_object('repeatUntil', removed_names ->> (e.repeat -> 'until' ->> 'month'))
        else '{}'
      end,
    orphaned = true
  where e.calendar_id = target_calendar
    and (
      e.start_date ->> 'month' = any(removed)
      or e.end_date ->> 'month' = any(removed)
      or e.repeat -> 'until' ->> 'month' = any(removed)
    );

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
