/**
 * Leap days and extra days, for databases created before 2026-11-30: the `leap_rules` column on
 * calendars, the `kind` and `in_week` columns on months, and their checks. Same definitions as
 * supabase/migrations/04_calendars.sql. Existing calendars get no leap rules, and their months
 * stay regular months. Safe to run more than once, in the SQL editor.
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

commit;
