create function public.update_calendar_events(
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
begin
  if changes ->> 'category' is not null and not exists (
    select 1 from public.calendar_event_categories cat
    where cat.id = (changes ->> 'category')::bigint and cat.calendar_id = target_calendar
  ) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  update public.calendar_events e set
    category = case when changes ? 'category' then (changes ->> 'category')::bigint else e.category end,
    hidden = case when changes ? 'hidden' then (changes ->> 'hidden')::boolean else e.hidden end,
    location = case when changes ? 'location' then changes ->> 'location' else e.location end
  where e.calendar_id = target_calendar and e.id = any(event_ids);

  get diagnostics updated = row_count;
  if updated <> (select count(distinct id) from unnest(event_ids) as id) then
    raise exception 'unknown_event' using errcode = '22023';
  end if;
end
$$;

revoke execute on function public.update_calendar_events from public, anon;
