/**
 * Leap days and extra days, for databases created before 2026-11-30: the `leap_rules` column on
 * calendars, the `kind` and `in_week` columns on months, and their checks. Same definitions as
 * supabase/migrations/04_calendars.sql. Existing calendars get no leap rules, and their months
 * stay regular months. Safe to run more than once, in the SQL editor.
 *
 * Also adds `update_calendar_months`, which changes a calendar's months and moves event dates
 * along with them (same definition as supabase/migrations/05_calendar_events.sql).
 *
 * Months shorter than 12 days (older data) are left as they are: the months check only applies
 * to new and changed rows until they are fixed, and a warning lists them.
 */
begin;

alter table public.calendars add column if not exists leap_rules jsonb not null default '[]';
comment on column public.calendars.leap_rules is
  'Days some years add to months (or remove from them): up to 12 rules { month, days, every, offset }, month being an index in calendar order. Empty: every year is the same.';

-- Shape of a calendar's leap rules: at most 12 objects { month, days, every, offset } of integers,
-- adding or removing 1 to 31 days to the month (its index in calendar order) every 1 to 10000
-- years, from year offset (0 to every - 1). Whether the months exist, and stay long enough, is
-- checked by the API: months are separate rows, written in separate requests.
-- CASE keeps each test behind the type checks before it: a malformed rule fails the check instead of erroring.
create or replace function public.is_valid_leap_rules(leap_rules jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(leap_rules) <> 'array' then false
    when jsonb_array_length(leap_rules) > 12 then false
    when exists (
      select 1 from jsonb_array_elements(leap_rules) as rule
      where case
        when jsonb_typeof(rule) <> 'object' then true
        when exists (
          select 1 from jsonb_object_keys(rule) as key
          where key not in ('month', 'days', 'every', 'offset')
        ) then true
        when jsonb_typeof(rule -> 'month') is distinct from 'number'
          or jsonb_typeof(rule -> 'days') is distinct from 'number'
          or jsonb_typeof(rule -> 'every') is distinct from 'number'
          or jsonb_typeof(rule -> 'offset') is distinct from 'number' then true
        when (rule ->> 'month')::numeric % 1 <> 0
          or (rule ->> 'days')::numeric % 1 <> 0
          or (rule ->> 'every')::numeric % 1 <> 0
          or (rule ->> 'offset')::numeric % 1 <> 0 then true
        when (rule ->> 'month')::numeric < 0 then true
        when (rule ->> 'days')::numeric not between -31 and 31 or (rule ->> 'days')::numeric = 0 then true
        when (rule ->> 'every')::numeric not between 1 and 10000 then true
        when (rule ->> 'offset')::numeric < 0
          or (rule ->> 'offset')::numeric >= (rule ->> 'every')::numeric then true
        else false
      end
    ) then false
    else true
  end
$$;

alter table public.calendars drop constraint if exists calendars_leap_rules_check;
alter table public.calendars
  add constraint calendars_leap_rules_check
  check (public.is_valid_leap_rules(leap_rules));

alter table public.calendar_months add column if not exists kind text not null default 'month';
alter table public.calendar_months add column if not exists in_week boolean not null default true;
comment on table public.calendar_months is 'A calendar month, or a block of extra days between months.';
comment on column public.calendar_months.kind is
  '"month": a regular month, at least 12 days. "extra": days outside the months (festivals…), 0 to 11 days; 0 means they only exist in the years a leap rule gives them days.';
comment on column public.calendar_months.in_week is
  'Extra days only: false when they have no weekday (the week carries on after them). Regular months are always in the week.';

-- Length of a month for its kind (leap days aside)
alter table public.calendar_months drop constraint if exists calendar_months_kind_check;
alter table public.calendar_months
  add constraint calendar_months_kind_check
  check (
    case kind
      when 'month' then days >= 12 and in_week
      when 'extra' then days between 0 and 11
      else false
    end
  )
  not valid;

do $$
declare
  too_short text;
begin
  select string_agg(format('%s (id %s, calendar %s): %s days', name, id, calendar_id, days), ', ')
  into too_short
  from public.calendar_months
  where not (
    case kind
      when 'month' then days >= 12 and in_week
      when 'extra' then days between 0 and 11
      else false
    end
  );

  if too_short is null then
    alter table public.calendar_months validate constraint calendar_months_kind_check;
  else
    raise warning 'Months not checked until fixed (a regular month has at least 12 days): %', too_short;
  end if;
end
$$;

-- Replaces a calendar's months and leap rules in one go. `new_months` lists the months in
-- calendar order, as { id?, name, days, kind, in_week }: months with an id are kept (renamed,
-- resized, moved), months without one are added, and the calendar's other months are deleted.
-- Positions are renumbered from 0. Event dates (start, end, repeat end) follow their month when
-- it moves; a month an event date is in cannot be deleted. `new_leap_rules` point to months by
-- their new index, and so does `new_today` when given; without it, today follows its month, and
-- the month it is in cannot be deleted. Runs as the caller: RLS decides who may change the
-- calendar.
-- The API checks the months and rules against each other first (see server/utils/calendarMonths.ts).
-- An earlier draft of this script had no `new_today` parameter
drop function if exists public.update_calendar_months(bigint, jsonb, jsonb);
create or replace function public.update_calendar_months(
  target_calendar bigint,
  new_months jsonb,
  new_leap_rules jsonb,
  new_today json default null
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
