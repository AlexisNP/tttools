create or replace function private.calendar_of_public_event(target_event bigint)
returns bigint language sql stable security definer set search_path = '' as $$
  select e.calendar_id from public.calendar_events e
  where e.id = target_event and not e.hidden and not e.orphaned and e.moderation_hidden_at is null
    and not private.has_shown_private_category(e.id, e.category)
$$;

alter policy "Allow anon access to non-hidden events in published calendars" on public.calendar_events
  using (
    not hidden and not orphaned and moderation_hidden_at is null and exists (
      select 1 from public.calendars
      where calendars.id = calendar_events.calendar_id and calendars.state = 'published'
    )
    and not private.has_shown_private_category(id, category)
  );
