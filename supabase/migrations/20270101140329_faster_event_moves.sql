create or replace function public.update_calendar_events(
  target_calendar bigint,
  event_ids bigint[],
  changes jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  updated bigint;
  wanted bigint;
  moves boolean := changes ? 'dates';
  ids bigint[];
  starts json[];
  ends json[];
  repeats jsonb[];
begin
  select count(distinct id) into wanted from unnest(event_ids) as id;

  if changes ->> 'category' is not null and not exists (
    select 1 from public.calendar_event_categories cat
    where cat.id = (changes ->> 'category')::bigint and cat.calendar_id = target_calendar
  ) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  if moves and (
    select count(distinct (d ->> 'id')::bigint) filter (where (d ->> 'id')::bigint = any(event_ids)) <> wanted
      or count(*) <> wanted
      or bool_or(jsonb_typeof(d -> 'startDate') is distinct from 'object')
    from jsonb_array_elements(changes -> 'dates') as d
  ) then
    raise exception 'missing_dates' using errcode = '22023';
  end if;

  select array_agg(w.id), array_agg((d.value -> 'startDate')::json),
    array_agg(nullif(d.value -> 'endDate', 'null')::json), array_agg(nullif(d.value -> 'repeat', 'null'))
  into ids, starts, ends, repeats
  from (select distinct unnest(event_ids) as id) as w
  left join jsonb_array_elements(coalesce(changes -> 'dates', '[]')) as d(value) on (d.value ->> 'id')::bigint = w.id;

  update public.calendar_events e set
    category = case when changes ? 'category' then (changes ->> 'category')::bigint else e.category end,
    hidden = case when changes ? 'hidden' then (changes ->> 'hidden')::boolean else e.hidden end,
    location = case when changes ? 'location' then changes ->> 'location' else e.location end,
    start_date = case when moves then sent.start_date else e.start_date end,
    end_date = case when moves then sent.end_date else e.end_date end,
    repeat = case when moves then sent.repeat else e.repeat end,
    orphaned = e.orphaned and not moves,
    removed_months = case when not moves then e.removed_months end
  from unnest(ids, starts, ends, repeats) as sent(id, start_date, end_date, repeat)
  where e.calendar_id = target_calendar and e.id = sent.id;

  get diagnostics updated = row_count;
  if updated <> wanted then
    raise exception 'unknown_event' using errcode = '22023';
  end if;

end
$$;
