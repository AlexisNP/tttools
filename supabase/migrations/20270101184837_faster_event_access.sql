create index calendar_events_calendar_id_id_idx on public.calendar_events (calendar_id, id);
drop index public.calendar_events_calendar_id_idx;

create function private.has_shown_private_category(target_event bigint, main_category bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.calendar_event_categories cat where cat.id = main_category and cat.hidden
  ) or exists (
    select 1 from public.calendar_event_categories_links l
    join public.calendar_event_categories cat on cat.id = l.calendar_event_category_id
    where l.calendar_event_id = target_event and cat.hidden and not l.secret
  )
$$;

create or replace function private.calendar_of_public_event(target_event bigint)
returns bigint language sql stable security definer set search_path = '' as $$
  select e.calendar_id from public.calendar_events e
  where e.id = target_event and not e.hidden and e.moderation_hidden_at is null
    and not private.has_shown_private_category(e.id, e.category)
$$;

alter policy "Allow anon access to non-hidden events in published calendars" on public.calendar_events
  using (
    not hidden and moderation_hidden_at is null and exists (
      select 1 from public.calendars
      where calendars.id = calendar_events.calendar_id and calendars.state = 'published'
    )
    and not private.has_shown_private_category(id, category)
  );
alter policy "Allow moderators to read public, reported or moderated events" on public.calendar_events
  using (
    (select public.can_moderate())
    and (
      (
        not hidden
        and exists (
          select 1 from public.calendars
          where calendars.id = calendar_events.calendar_id and calendars.state = 'published'
        )
        and not private.has_shown_private_category(id, category)
      )
      or exists (
        select 1 from public.content_reports r where r.target = 'event' and r.target_id = calendar_events.id
      )
      or moderation_hidden_at is not null
      or review_requested_at is not null
    )
  );
drop function private.event_has_private_category(bigint);
