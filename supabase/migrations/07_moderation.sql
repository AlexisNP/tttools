/**
 * MODERATION
 * Who moderates, the guard on the moderation columns of worlds, calendars and events,
 * and what moderators may read and update.
 */

insert into public.role_permissions (role, permission) values
  ('moderator', 'content.moderate'),
  ('admin', 'content.moderate'),
  ('sa', 'content.moderate')
on conflict do nothing;

create function public.guard_moderation_columns()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  moderation_keys text[] := array[
    'moderation_hidden_at', 'moderation_note', 'review_requested_at',
    'review_status', 'reviewed_at', 'reviewed_by'
  ];
  old_row jsonb;
  new_row jsonb;
  changed text[];
  content_changed boolean;
  is_owner boolean;
  checked boolean := current_user in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if checked and not public.can_moderate() then
      new := jsonb_populate_record(new, jsonb_build_object(
        'moderation_hidden_at', null,
        'moderation_note', null,
        'review_requested_at', null,
        'review_status', 'pending',
        'reviewed_at', null,
        'reviewed_by', null
      ));
    end if;
    return new;
  end if;

  old_row := to_jsonb(old);
  new_row := to_jsonb(new);
  select coalesce(array_agg(k), '{}') into changed
  from unnest(moderation_keys) k
  where old_row -> k is distinct from new_row -> k;
  content_changed := (old_row - moderation_keys - 'updated_at') is distinct from
    (new_row - moderation_keys - 'updated_at');

  if checked and cardinality(changed) > 0 and not public.can_moderate() then
    if changed = array['review_requested_at']
      and old.review_requested_at is null
      and new.review_requested_at is not null
      and (old.moderation_hidden_at is not null or old_row ->> 'review_status' = 'rejected')
    then
      new.review_requested_at := now();
    else
      raise exception 'moderation_only' using errcode = '42501';
    end if;
  end if;

  if checked and content_changed and public.can_moderate() then
    if tg_table_name = 'worlds' then
      is_owner := (old_row ->> 'gm_id')::uuid = auth.uid();
    elsif tg_table_name = 'calendars' then
      is_owner := exists (
        select 1 from public.worlds w
        where w.id = (old_row ->> 'world_id')::bigint and w.gm_id = auth.uid()
      );
    else
      is_owner := exists (
        select 1 from public.calendars c
        join public.worlds w on w.id = c.world_id
        where c.id = (old_row ->> 'calendar_id')::bigint and w.gm_id = auth.uid()
      );
    end if;
    if not coalesce(is_owner, false) then
      raise exception 'moderators_cannot_edit' using errcode = '42501';
    end if;
  end if;

  if cardinality(changed) > 0 and not content_changed and old_row ? 'updated_at' then
    new.updated_at := old.updated_at;
  end if;

  return new;
end;
$$;

create trigger moderation_guard before insert or update on public.worlds
  for each row execute procedure public.guard_moderation_columns();
create trigger moderation_guard before insert or update on public.calendars
  for each row execute procedure public.guard_moderation_columns();
create trigger moderation_guard before insert or update on public.calendar_events
  for each row execute procedure public.guard_moderation_columns();

create policy "Allow moderators to read published worlds" on public.worlds
  for select
  to authenticated
  using ( (select public.can_moderate()) and state = 'published' );

create policy "Allow moderators to read published calendars" on public.calendars
  for select
  to authenticated
  using (
    (select public.can_moderate())
    and state = 'published'
    and exists (
      select 1
      from public.worlds
      where worlds.id = calendars.world_id
      and worlds.state = 'published'
    )
  );

create policy "Allow moderators to read public events" on public.calendar_events
  for select
  to authenticated
  using (
    (select public.can_moderate())
    and not hidden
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
  );

create policy "Allow moderators to update worlds" on public.worlds
  for update
  to authenticated
  using ( (select public.can_moderate()) )
  with check ( (select public.can_moderate()) );
create policy "Allow moderators to update calendars" on public.calendars
  for update
  to authenticated
  using ( (select public.can_moderate()) )
  with check ( (select public.can_moderate()) );
create policy "Allow moderators to update events" on public.calendar_events
  for update
  to authenticated
  using ( (select public.can_moderate()) )
  with check ( (select public.can_moderate()) );
