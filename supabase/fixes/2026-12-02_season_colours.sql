/**
 * Season colours, for databases created before them: seasons may have a `color`, one of the app
 * colours. Same definition as supabase/migrations/04_calendars.sql. Existing seasons keep no
 * colour. Safe to run more than once, in the SQL editor, after 2026-12-02_calendar_seasons.sql.
 *
 * The check only gets looser: existing rows stay valid, and calendars_seasons_check picks the
 * new definition up as it is.
 */
begin;

comment on column public.calendars.seasons is
  'Seasons: up to 12 { name, month, color? }, month being the index (in calendar order) of the month the season starts with, one season per month, color one of app_colors (none: no colour). A season lasts until the next one starts, past the end of the year if need be. Empty: no seasons.';

-- Shape of a calendar's seasons: at most 12 objects { name, month, color? }, a non-blank name of
-- at most 64 characters, a whole month index (in calendar order) and, optionally, one of the app
-- colours; no two seasons starting with the same month. Whether the months exist is checked by
-- the API, as for leap rules.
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
          where key not in ('name', 'month', 'color')
        ) then true
        when jsonb_typeof(season -> 'name') is distinct from 'string'
          or jsonb_typeof(season -> 'month') is distinct from 'number' then true
        when (season ->> 'name') !~ '\S' or char_length(season ->> 'name') > 64 then true
        when (season ->> 'month')::numeric % 1 <> 0 or (season ->> 'month')::numeric < 0 then true
        when season ? 'color' and (
          jsonb_typeof(season -> 'color') is distinct from 'string'
          or not ((season ->> 'color') = any (enum_range(null::public.app_colors)::text[]))
        ) then true
        else false
      end
    ) then false
    when (
      select count(distinct (season ->> 'month')::numeric) from jsonb_array_elements(seasons) as season
    ) <> jsonb_array_length(seasons) then false
    else true
  end
$$;

commit;
