create function private.owns_moderated_content(in_world bigint, in_calendar bigint, in_event bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.worlds w
    where w.gm_id = auth.uid() and w.id = coalesce(
      in_world,
      (select c.world_id from public.calendars c where c.id = in_calendar),
      (
        select c.world_id from public.calendar_events e
        join public.calendars c on c.id = e.calendar_id
        where e.id = in_event
      )
    )
  )
$$;

alter policy "Allow owners to read the notes on their content" on public.moderation_notes
  using ( private.owns_moderated_content(world_id, calendar_id, event_id) );
