/**
 * The moderation state as the API reads it, for databases created before 2026-12-20 (third
 * script of that day): the `moderation` computed field of worlds, calendars and events, which
 * only their owner and moderators get. Same definitions as supabase/migrations/07_moderation.sql.
 * Safe to run more than once, in the SQL editor, after 2026-12-20_content_reports.sql.
 */
begin;

create or replace function public.moderation(public.worlds)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when $1.moderation_hidden_at is null and $1.moderation_note is null and $1.review_requested_at is null
      then null
    when $1.gm_id = auth.uid() or public.can_moderate()
      then jsonb_build_object(
        'hiddenAt', $1.moderation_hidden_at,
        'note', $1.moderation_note,
        'reviewRequestedAt', $1.review_requested_at
      )
  end
$$;

create or replace function public.moderation(public.calendars)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when exists (select 1 from public.worlds w where w.id = $1.world_id and w.gm_id = auth.uid())
      or public.can_moderate()
      then jsonb_build_object(
        'reviewStatus', $1.review_status,
        'reviewedAt', $1.reviewed_at,
        'hiddenAt', $1.moderation_hidden_at,
        'note', $1.moderation_note,
        'reviewRequestedAt', $1.review_requested_at
      )
  end
$$;

create or replace function public.moderation(public.calendar_events)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when $1.moderation_hidden_at is null and $1.moderation_note is null and $1.review_requested_at is null
      then null
    when exists (
        select 1
        from public.calendars c
        join public.worlds w on w.id = c.world_id
        where c.id = $1.calendar_id and w.gm_id = auth.uid()
      )
      or public.can_moderate()
      then jsonb_build_object(
        'hiddenAt', $1.moderation_hidden_at,
        'note', $1.moderation_note,
        'reviewRequestedAt', $1.review_requested_at
      )
  end
$$;

commit;
