/**
 * Hidden event categories, for databases created before 2026-12-04: the `hidden` flag on event
 * categories and the check on their names, the policies keeping hidden categories and their
 * events from other users, and `update_calendar_categories`. Same definitions as
 * supabase/migrations/05_calendar_events.sql. Existing categories stay public.
 * Fails if a category has a blank name or one over 64 characters: rename it first.
 * Safe to run more than once, in the SQL editor, after 2026-12-03_calendar_eras.sql.
 */
begin;

alter table public.calendar_event_categories add column if not exists hidden boolean not null default false;
comment on column public.calendar_event_categories.hidden is
  'Whether the category is the GM''s own: other users see neither the category nor its events, which are private like hidden events.';

-- A non-blank name of at most 64 characters (a calendar's names are distinct, ignoring case: see
-- update_calendar_categories)
alter table public.calendar_event_categories drop constraint if exists calendar_event_categories_name_check;
alter table public.calendar_event_categories
  add constraint calendar_event_categories_name_check
  check (char_length(btrim(name)) between 1 and 64);

-- Hidden categories are the GM's own
drop policy if exists "Allow anonymous access to published event categories" on public.calendar_event_categories;
create policy "Allow anonymous access to published event categories" on public.calendar_event_categories
    for select
    to authenticated, anon
    using (
        not hidden and exists (
            select 1
            from public.calendars c
            where c.id = calendar_event_categories.calendar_id
            and c.state = 'published'
        )
    );

-- Events of a hidden category are private too. The category's own RLS also applies in the
-- subquery: visitors only find public categories of published calendars there.
drop policy if exists "Allow anon access to non-hidden events in published calendars" on public.calendar_events;
create policy "Allow anon access to non-hidden events in published calendars" on public.calendar_events
    for select
    to authenticated, anon
    using (
        not hidden and exists (
            select 1
            from public.calendars
            where calendars.id = calendar_events.calendar_id
            and calendars.state = 'published'
        ) and (
            category is null or exists (
                select 1
                from public.calendar_event_categories cat
                where cat.id = calendar_events.category
                and not cat.hidden
            )
        )
    );

-- A calendar's event categories
-- Replaces a calendar's categories in one go. `new_categories` lists them as { id?, name, color?,
-- hidden? }: categories with an id are kept (renamed, recoloured, hidden or shown), categories
-- without one are added, and the calendar's other categories are deleted (their events lose their
-- category). At most 50, with distinct names (trimmed, ignoring case). Runs as the caller: RLS
-- decides who may change the calendar.
-- The API checks the categories first (see models/Category.ts).
create or replace function public.update_calendar_categories(
  target_calendar bigint,
  new_categories jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  old_ids bigint[];
  kept_ids bigint[];
begin
  perform 1 from public.calendars c where c.id = target_calendar for update;
  if not found then
    raise exception 'calendar_not_found' using errcode = 'P0002';
  end if;

  if jsonb_typeof(new_categories) is distinct from 'array'
    or jsonb_array_length(new_categories) > 50 then
    raise exception 'too_many_categories' using errcode = '22023';
  end if;

  if (select count(*) <> count(distinct lower(btrim(n ->> 'name')))
      from jsonb_array_elements(new_categories) as n) then
    raise exception 'same_category_name' using errcode = '23505';
  end if;

  select coalesce(array_agg(cat.id), '{}')
  into old_ids
  from public.calendar_event_categories cat
  where cat.calendar_id = target_calendar;

  select coalesce(array_agg((n ->> 'id')::bigint), '{}')
  into kept_ids
  from jsonb_array_elements(new_categories) as n
  where n ->> 'id' is not null;

  -- Kept categories must be this calendar's, once each
  if not (kept_ids <@ old_ids)
    or cardinality(kept_ids) <> (select count(distinct id) from unnest(kept_ids) as id) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  delete from public.calendar_event_categories cat
  where cat.calendar_id = target_calendar and not (cat.id = any(kept_ids));

  update public.calendar_event_categories cat set
    name = btrim(n ->> 'name'),
    color = coalesce(n ->> 'color', 'black')::public.app_colors,
    hidden = coalesce((n ->> 'hidden')::boolean, false)
  from jsonb_array_elements(new_categories) as n
  where cat.id = (n ->> 'id')::bigint and cat.calendar_id = target_calendar;

  insert into public.calendar_event_categories (name, color, hidden, calendar_id)
  select
    btrim(n ->> 'name'),
    coalesce(n ->> 'color', 'black')::public.app_colors,
    coalesce((n ->> 'hidden')::boolean, false),
    target_calendar
  from jsonb_array_elements(new_categories) as n
  where n ->> 'id' is null;
end
$$;

commit;
