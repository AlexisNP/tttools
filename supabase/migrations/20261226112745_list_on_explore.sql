alter table public.calendars add column list_on_explore boolean not null default false;

alter table public.calendars disable trigger handle_updated_at;
update public.calendars set list_on_explore = true where state = 'published';
alter table public.calendars enable trigger handle_updated_at;

grant insert (list_on_explore), update (list_on_explore) on public.calendars to authenticated;

create or replace function public.save_calendar(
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
      list_on_explore = coalesce((new_details ->> 'list_on_explore')::boolean, c.list_on_explore),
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
