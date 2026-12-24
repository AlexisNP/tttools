create function public.save_calendar(
  target_calendar bigint,
  new_months jsonb,
  new_leap_rules jsonb,
  new_seasons jsonb,
  new_eras jsonb,
  new_today json default null,
  orphan_events bigint[] default '{}',
  restore_events bigint[] default '{}',
  new_categories jsonb default null,
  new_moons jsonb default null,
  new_details jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform public.update_calendar_months(
    target_calendar, new_months, new_leap_rules, new_today, new_seasons, new_eras);

  if new_categories is not null then
    perform public.update_calendar_categories(target_calendar, new_categories);
  end if;

  if new_moons is not null then
    perform public.update_calendar_moons(target_calendar, new_moons);
  end if;

  if new_details is not null then
    update public.calendars c set
      name = coalesce(new_details ->> 'name', c.name),
      world_id = coalesce((new_details ->> 'world_id')::bigint, c.world_id),
      state = coalesce((new_details ->> 'state')::public.calendar_state, c.state),
      color = case when new_details ? 'color' then (new_details ->> 'color')::public.app_colors else c.color end,
      weekdays = coalesce(new_details -> 'weekdays', c.weekdays),
      week_start = coalesce((new_details ->> 'week_start')::int, c.week_start)
    where c.id = target_calendar;
  end if;

  update public.calendar_events e set orphaned = true
  where e.calendar_id = target_calendar and e.id = any(orphan_events) and not e.orphaned;

  update public.calendar_events e set orphaned = false
  where e.calendar_id = target_calendar and e.id = any(restore_events) and e.orphaned;
end
$$;

revoke execute on function public.save_calendar from public, anon;
