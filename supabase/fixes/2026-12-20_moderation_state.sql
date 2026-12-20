/**
 * Moderation state, for databases created before 2026-12-20: the content.moderate permission
 * and its roles, the review_status type, the moderation columns of worlds, calendars and
 * events, their guard trigger, public policies that leave out hidden content, the moderators'
 * read and update policies, and users profiles readable only by their owner and moderators.
 * Same definitions as supabase/migrations/01_base.sql, 02_users_and_roles.sql, 03_worlds.sql,
 * 04_calendars.sql, 05_calendar_events.sql and 07_moderation.sql. Calendars already published
 * are approved.
 * Safe to run more than once, in the SQL editor, after 2026-12-16_orphaned_months.sql.
 */
alter type public.app_permission add value if not exists 'content.moderate';
do $$
begin
  if not exists (
    select 1 from pg_type where typname = 'review_status' and typnamespace = 'public'::regnamespace
  ) then
    create type public.review_status as enum ('pending', 'approved', 'rejected');
  end if;
end;
$$;

begin;

alter table public.worlds
  add column if not exists moderation_hidden_at timestamptz,
  add column if not exists moderation_note text,
  add column if not exists review_requested_at timestamptz;
alter table public.worlds drop constraint if exists worlds_moderation_note_check;
alter table public.worlds add constraint worlds_moderation_note_check
  check (moderation_note is null or char_length(moderation_note) <= 4000);

alter table public.calendars
  add column if not exists review_status review_status not null default 'pending',
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references public.users on delete set null,
  add column if not exists moderation_hidden_at timestamptz,
  add column if not exists moderation_note text,
  add column if not exists review_requested_at timestamptz;
alter table public.calendars drop constraint if exists calendars_moderation_note_check;
alter table public.calendars add constraint calendars_moderation_note_check
  check (moderation_note is null or char_length(moderation_note) <= 4000);

alter table public.calendar_events
  add column if not exists moderation_hidden_at timestamptz,
  add column if not exists moderation_note text,
  add column if not exists review_requested_at timestamptz;
alter table public.calendar_events drop constraint if exists calendar_events_moderation_note_check;
alter table public.calendar_events add constraint calendar_events_moderation_note_check
  check (moderation_note is null or char_length(moderation_note) <= 4000);

create or replace function public.can_moderate()
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select public.authorize('content.moderate')
$$;

drop policy if exists "Allow public read access" on public.users;
drop policy if exists "Allow logged-in read access" on public.users;
drop policy if exists "Allow individual read access" on public.users;
create policy "Allow individual read access" on public.users for select using ( auth.uid() = id );
drop policy if exists "Allow moderators to read users" on public.users;
create policy "Allow moderators to read users" on public.users for select using ( (select public.can_moderate()) );

drop policy if exists "Allow public access to published worlds" on public.worlds;
create policy "Allow public access to published worlds" on public.worlds
    for select
    to authenticated, anon
    using (state = 'published' and moderation_hidden_at is null);

drop policy if exists "Allow public access to published calendars" on public.calendars;
create policy "Allow public access to published calendars" on public.calendars
    for select
    to authenticated, anon
    using (
        exists (
            select 1
            from public.worlds
            where worlds.id = calendars.world_id
            and worlds.state = 'published'
            and worlds.moderation_hidden_at is null
            and calendars.state = 'published'
            and calendars.moderation_hidden_at is null
        )
    );

drop policy if exists "Allow anon access to non-hidden events in published calendars" on public.calendar_events;
create policy "Allow anon access to non-hidden events in published calendars" on public.calendar_events
    for select
    to authenticated, anon
    using (
        not hidden and moderation_hidden_at is null and exists (
            select 1
            from public.calendars
            where calendars.id = calendar_events.calendar_id
            and calendars.state = 'published'
        ) and (
            category is null or exists (
                select 1
                from public.calendar_event_categories cat
                where cat.id = calendar_events.category
                and not cat.hidden
            )
        )
    );

insert into public.role_permissions (role, permission) values
  ('moderator', 'content.moderate'),
  ('admin', 'content.moderate'),
  ('sa', 'content.moderate')
on conflict do nothing;

create or replace function public.guard_moderation_columns()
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

drop trigger if exists moderation_guard on public.worlds;
create trigger moderation_guard before insert or update on public.worlds
  for each row execute procedure public.guard_moderation_columns();
drop trigger if exists moderation_guard on public.calendars;
create trigger moderation_guard before insert or update on public.calendars
  for each row execute procedure public.guard_moderation_columns();
drop trigger if exists moderation_guard on public.calendar_events;
create trigger moderation_guard before insert or update on public.calendar_events
  for each row execute procedure public.guard_moderation_columns();

drop policy if exists "Allow moderators to read published worlds" on public.worlds;
create policy "Allow moderators to read published worlds" on public.worlds
  for select
  to authenticated
  using ( (select public.can_moderate()) and state = 'published' );

drop policy if exists "Allow moderators to read published calendars" on public.calendars;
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

drop policy if exists "Allow moderators to read public events" on public.calendar_events;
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

drop policy if exists "Allow moderators to update worlds" on public.worlds;
create policy "Allow moderators to update worlds" on public.worlds
  for update
  to authenticated
  using ( (select public.can_moderate()) )
  with check ( (select public.can_moderate()) );
drop policy if exists "Allow moderators to update calendars" on public.calendars;
create policy "Allow moderators to update calendars" on public.calendars
  for update
  to authenticated
  using ( (select public.can_moderate()) )
  with check ( (select public.can_moderate()) );
drop policy if exists "Allow moderators to update events" on public.calendar_events;
create policy "Allow moderators to update events" on public.calendar_events
  for update
  to authenticated
  using ( (select public.can_moderate()) )
  with check ( (select public.can_moderate()) );

update public.calendars
set review_status = 'approved', reviewed_at = now()
where state = 'published' and review_status = 'pending';

commit;
