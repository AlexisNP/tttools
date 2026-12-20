/**
 * What the moderation dashboard reads, for databases created before 2026-12-20 (fourth script of
 * that day): events keep their `updated_at`, moderators also read the content they hid or
 * whose owner asks for a review, and calendars get the `edited_since_review` computed field.
 * Same definitions as supabase/migrations/05_calendar_events.sql and 07_moderation.sql.
 * Safe to run more than once, in the SQL editor, after 2026-12-20_moderation_fields.sql.
 */
begin;

drop trigger if exists handle_updated_at on public.calendar_events;
create trigger handle_updated_at before update on public.calendar_events
  for each row execute procedure moddatetime (updated_at);

drop policy if exists "Allow moderators to read published or reported worlds" on public.worlds;
drop policy if exists "Allow moderators to read published or reported calendars" on public.calendars;
drop policy if exists "Allow moderators to read public or reported events" on public.calendar_events;

drop policy if exists "Allow moderators to read published, reported or moderated worlds" on public.worlds;
create policy "Allow moderators to read published, reported or moderated worlds" on public.worlds
  for select
  to authenticated
  using (
    (select public.can_moderate())
    and (
      state = 'published'
      or exists (
        select 1
        from public.content_reports r
        where r.target = 'world' and r.target_id = worlds.id
      )
      or moderation_hidden_at is not null
      or review_requested_at is not null
    )
  );

drop policy if exists "Allow moderators to read published, reported or moderated calendars" on public.calendars;
create policy "Allow moderators to read published, reported or moderated calendars" on public.calendars
  for select
  to authenticated
  using (
    (select public.can_moderate())
    and (
      (
        state = 'published'
        and exists (
          select 1
          from public.worlds
          where worlds.id = calendars.world_id
          and worlds.state = 'published'
        )
      )
      or exists (
        select 1
        from public.content_reports r
        where r.target = 'calendar' and r.target_id = calendars.id
      )
      or moderation_hidden_at is not null
      or review_requested_at is not null
    )
  );

drop policy if exists "Allow moderators to read public, reported or moderated events" on public.calendar_events;
create policy "Allow moderators to read public, reported or moderated events" on public.calendar_events
  for select
  to authenticated
  using (
    (select public.can_moderate())
    and (
      (
        not hidden
        and exists (
          select 1
          from public.calendars
          where calendars.id = calendar_events.calendar_id
          and calendars.state = 'published'
        )
        and (
          category is null or exists (
            select 1
            from public.calendar_event_categories cat
            where cat.id = calendar_events.category
            and not cat.hidden
          )
        )
      )
      or exists (
        select 1
        from public.content_reports r
        where r.target = 'event' and r.target_id = calendar_events.id
      )
      or moderation_hidden_at is not null
      or review_requested_at is not null
    )
  );

create or replace function public.edited_since_review(public.calendars)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select $1.reviewed_at is not null and (
    coalesce($1.updated_at > $1.reviewed_at, false)
    or exists (
      select 1 from public.worlds w
      where w.id = $1.world_id and w.updated_at > $1.reviewed_at
    )
    or exists (
      select 1 from public.calendar_events e
      where e.calendar_id = $1.id and greatest(e.created_at, e.updated_at) > $1.reviewed_at
    )
  )
$$;

commit;
