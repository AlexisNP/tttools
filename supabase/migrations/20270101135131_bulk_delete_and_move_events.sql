create index content_reports_event_id_idx on public.content_reports (event_id) where event_id is not null;
create index moderation_actions_event_id_idx on public.moderation_actions (event_id) where event_id is not null;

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

  update public.calendar_events e set
    category = case when changes ? 'category' then (changes ->> 'category')::bigint else e.category end,
    hidden = case when changes ? 'hidden' then (changes ->> 'hidden')::boolean else e.hidden end,
    location = case when changes ? 'location' then changes ->> 'location' else e.location end,
    start_date = case when moves then sent.start_date else e.start_date end,
    end_date = case when moves then sent.end_date else e.end_date end,
    repeat = case when moves then sent.repeat else e.repeat end,
    orphaned = e.orphaned and not moves,
    removed_months = case when not moves then e.removed_months end
  from (
    select wanted_id as id, (d.value -> 'startDate')::json as start_date,
      nullif(d.value -> 'endDate', 'null')::json as end_date, nullif(d.value -> 'repeat', 'null') as repeat
    from (select distinct unnest(event_ids) as wanted_id) as w
    left join jsonb_array_elements(coalesce(changes -> 'dates', '[]')) as d(value) on (d.value ->> 'id')::bigint = wanted_id
  ) as sent
  where e.calendar_id = target_calendar and e.id = sent.id;

  get diagnostics updated = row_count;
  if updated <> wanted then
    raise exception 'unknown_event' using errcode = '22023';
  end if;

end
$$;

create function public.delete_calendar_events(target_calendar bigint, event_ids bigint[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  deleted bigint;
begin
  delete from public.calendar_events e
  where e.calendar_id = target_calendar and e.id = any(event_ids);

  get diagnostics deleted = row_count;
  if deleted <> (select count(distinct id) from unnest(event_ids) as id) then
    raise exception 'unknown_event' using errcode = '22023';
  end if;
end
$$;

revoke execute on function public.delete_calendar_events from public, anon;
