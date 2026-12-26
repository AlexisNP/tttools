revoke insert, update, truncate, references, trigger on
  public.worlds, public.world_players, public.calendars, public.calendar_months, public.calendar_moons,
  public.calendar_event_categories, public.calendar_events, public.calendar_event_categories_links,
  public.characters, public.character_categories, public.character_categories_links,
  public.moderation_actions, public.content_reports
from anon, authenticated;

grant insert (name, description, color, scene, state, gm_id) on public.worlds to authenticated;
grant update (name, description, color, scene, state, gm_id, banner_path,
  moderation_hidden_at, moderation_note, review_requested_at) on public.worlds to authenticated;

grant insert (name, today, color, state, weekdays, week_start, leap_rules, seasons, eras, world_id)
  on public.calendars to authenticated;
grant update (name, today, color, state, weekdays, week_start, leap_rules, seasons, eras, world_id,
  review_status, reviewed_at, reviewed_by, moderation_hidden_at, moderation_note, review_requested_at)
  on public.calendars to authenticated;

grant insert (name, days, position, kind, in_week, calendar_id) on public.calendar_months to authenticated;
grant update (name, days, position, kind, in_week) on public.calendar_months to authenticated;

grant insert (name, cycle, shift, rounding, color, shadow_color, hidden, calendar_id)
  on public.calendar_moons to authenticated;
grant update (name, cycle, shift, rounding, color, shadow_color, hidden)
  on public.calendar_moons to authenticated;

grant insert (name, color, hidden, calendar_id) on public.calendar_event_categories to authenticated;
grant update (name, color, hidden) on public.calendar_event_categories to authenticated;

grant insert (title, description, location, start_date, end_date, category, hidden, wiki, repeat,
  orphaned, removed_months, calendar_id) on public.calendar_events to authenticated;
grant update (title, description, location, start_date, end_date, category, hidden, wiki, repeat,
  orphaned, removed_months, calendar_id, moderation_hidden_at, moderation_note, review_requested_at)
  on public.calendar_events to authenticated;

grant insert (name, description, birth, death, category, hidden_birth, hidden_death, wiki, world_id),
  update (name, description, birth, death, category, hidden_birth, hidden_death, wiki, world_id)
  on public.characters to authenticated;

grant insert (action, target, target_id, world_id, calendar_id, event_id, note, actor_id, owner_id,
  ban_reasons, ban_expires_at, removed_name) on public.moderation_actions to authenticated;
grant insert (target, target_id, world_id, calendar_id, event_id, reason, details, snapshot, status,
  reporter_id, owner_id), update (status, resolved_at, resolved_by) on public.content_reports to authenticated;

alter table public.calendar_months add column updated_at timestamptz;
alter table public.calendar_moons add column updated_at timestamptz;
alter table public.calendar_event_categories add column updated_at timestamptz;
alter table public.calendar_months alter column updated_at set default now();
alter table public.calendar_moons alter column updated_at set default now();
alter table public.calendar_event_categories alter column updated_at set default now();
create trigger handle_updated_at before update on public.calendar_months
  for each row execute procedure extensions.moddatetime (updated_at);
create trigger handle_updated_at before update on public.calendar_moons
  for each row execute procedure extensions.moddatetime (updated_at);
create trigger handle_updated_at before update on public.calendar_event_categories
  for each row execute procedure extensions.moddatetime (updated_at);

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
    or exists (
      select 1 from public.calendar_months m
      where m.calendar_id = $1.id and m.updated_at > $1.reviewed_at
    )
    or exists (
      select 1 from public.calendar_moons m
      where m.calendar_id = $1.id and m.updated_at > $1.reviewed_at
    )
    or exists (
      select 1 from public.calendar_event_categories c
      where c.calendar_id = $1.id and c.updated_at > $1.reviewed_at
    )
  )
$$;

alter table public.calendar_events add constraint calendar_events_wiki_check
  check (wiki is null or (wiki ~* '^https?://' and char_length(wiki) <= 2048));
alter table public.characters add constraint characters_wiki_check
  check (wiki is null or (wiki ~* '^https?://' and char_length(wiki) <= 2048));
