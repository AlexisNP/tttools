create table public.moderation_notes (
  id              bigint generated always as identity primary key,
  world_id        bigint unique references public.worlds on delete cascade,
  calendar_id     bigint unique references public.calendars on delete cascade,
  event_id        bigint unique references public.calendar_events on delete cascade,
  note            text not null,
  constraint moderation_notes_target_check check (num_nonnulls(world_id, calendar_id, event_id) = 1),
  constraint moderation_notes_note_check check (char_length(note) <= 4000)
);
alter table public.moderation_notes enable row level security;
revoke all on public.moderation_notes from anon, authenticated;
grant select, delete on public.moderation_notes to authenticated;
grant insert (world_id, calendar_id, event_id, note) on public.moderation_notes to authenticated;
grant select on public.moderation_notes to anon;

create policy "Allow owners to read the notes on their content" on public.moderation_notes
  for select to authenticated using (
    exists (select 1 from public.worlds w where w.id = moderation_notes.world_id and w.gm_id = (select auth.uid()))
    or exists (
      select 1 from public.calendars c join public.worlds w on w.id = c.world_id
      where c.id = moderation_notes.calendar_id and w.gm_id = (select auth.uid())
    )
    or exists (
      select 1 from public.calendar_events e
      join public.calendars c on c.id = e.calendar_id
      join public.worlds w on w.id = c.world_id
      where e.id = moderation_notes.event_id and w.gm_id = (select auth.uid())
    )
  );
create policy "Allow moderators to read notes" on public.moderation_notes
  for select to authenticated using ( (select public.can_moderate()) );
create policy "Allow moderators to write notes" on public.moderation_notes
  for insert to authenticated with check ( (select public.can_moderate()) );
create policy "Allow moderators to delete notes" on public.moderation_notes
  for delete to authenticated using ( (select public.can_moderate()) );
create policy "Banned accounts cannot post" on public.moderation_notes
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

insert into public.moderation_notes (world_id, note)
  select id, moderation_note from public.worlds where moderation_note is not null;
insert into public.moderation_notes (calendar_id, note)
  select id, moderation_note from public.calendars where moderation_note is not null;
insert into public.moderation_notes (event_id, note)
  select id, moderation_note from public.calendar_events where moderation_note is not null;

update public.worlds set moderation_note = null where moderation_note is not null;
update public.calendars set moderation_note = null, reviewed_by = null
  where moderation_note is not null or reviewed_by is not null;
update public.calendar_events set moderation_note = null where moderation_note is not null;

create or replace function public.moderate(
  item_target public.report_target,
  item_id bigint,
  chosen_action public.moderation_action,
  action_note text default null
)
returns public.moderation_actions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item record;
  result public.moderation_actions;
  item_table text := case item_target
    when 'world' then 'worlds'
    when 'calendar' then 'calendars'
    else 'calendar_events'
  end;
begin
  if not public.can_moderate() then
    raise exception 'moderation_only' using errcode = '42501';
  end if;
  if chosen_action = 'request_review'
    or (chosen_action in ('approve', 'reject') and item_target <> 'calendar') then
    raise exception 'action_not_allowed' using errcode = '22023';
  end if;
  action_note := nullif(btrim(action_note), '');
  if chosen_action in ('hide', 'reject') and action_note is null then
    raise exception 'note_required' using errcode = '22023';
  end if;

  select * into item from public.moderation_item(item_target, item_id);
  if not found and (chosen_action <> 'dismiss' or not exists (
    select 1 from public.content_reports r
    where r.target = item_target and r.target_id = item_id and r.status = 'open'
  )) then
    raise exception 'target_not_found' using errcode = 'P0002';
  end if;

  if chosen_action = 'approve' then
    update public.calendars c set
      review_status = 'approved',
      reviewed_at = now(),
      review_requested_at = null
    where c.id = item_id;
  elsif chosen_action = 'reject' then
    update public.calendars c set
      review_status = 'rejected',
      reviewed_at = now(),
      review_requested_at = null
    where c.id = item_id;
  elsif chosen_action = 'hide' then
    execute format(
      'update public.%I set moderation_hidden_at = coalesce(moderation_hidden_at, now()), '
      'review_requested_at = null where id = $1',
      item_table
    ) using item_id;
  elsif chosen_action = 'restore' then
    execute format(
      'update public.%I set moderation_hidden_at = null, review_requested_at = null where id = $1 '
      'and (moderation_hidden_at is not null or review_requested_at is not null)',
      item_table
    ) using item_id;
  else
    execute format(
      'update public.%I set review_requested_at = null where id = $1 and review_requested_at is not null',
      item_table
    ) using item_id;
  end if;

  if chosen_action in ('hide', 'reject')
    or (chosen_action = 'approve' and item.hidden_at is null)
    or (chosen_action = 'restore' and item.review_status is distinct from 'rejected') then
    delete from public.moderation_notes n
    where (item_target = 'world' and n.world_id = item_id)
      or (item_target = 'calendar' and n.calendar_id = item_id)
      or (item_target = 'event' and n.event_id = item_id);
  end if;
  if chosen_action in ('hide', 'reject') then
    insert into public.moderation_notes (world_id, calendar_id, event_id, note)
    values (
      case when item_target = 'world' then item_id end,
      case when item_target = 'calendar' then item_id end,
      case when item_target = 'event' then item_id end,
      action_note
    );
  end if;

  update public.content_reports r set
    status = case when chosen_action = 'dismiss' then 'dismissed' else 'resolved' end::public.report_status,
    resolved_at = now(),
    resolved_by = auth.uid()
  where r.target = item_target and r.target_id = item_id and r.status = 'open';

  insert into public.moderation_actions
    (action, target, target_id, world_id, calendar_id, event_id, owner_id, note)
  values (
    chosen_action, item_target, item_id, item.world_id, item.calendar_id, item.event_id,
    coalesce(item.owner_id, (
      select r.owner_id from public.content_reports r
      where r.target = item_target and r.target_id = item_id and r.owner_id is not null
      limit 1
    )),
    action_note
  )
  returning * into result;
  return result;
end;
$$;

create or replace function public.moderation(public.worlds)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when $1.moderation_hidden_at is null and $1.review_requested_at is null
      then null
    when $1.gm_id = auth.uid() or public.can_moderate()
      then jsonb_build_object(
        'hiddenAt', $1.moderation_hidden_at,
        'note', (select n.note from public.moderation_notes n where n.world_id = $1.id),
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
        'note', (select n.note from public.moderation_notes n where n.calendar_id = $1.id),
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
    when $1.moderation_hidden_at is null and $1.review_requested_at is null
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
        'note', (select n.note from public.moderation_notes n where n.event_id = $1.id),
        'reviewRequestedAt', $1.review_requested_at
      )
  end
$$;

create or replace function public.export_account()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'account', jsonb_build_object(
      'id', u.id, 'email', u.email, 'phone', u.phone, 'createdAt', u.created_at,
      'lastSignInAt', u.last_sign_in_at, 'metadata', u.raw_user_meta_data,
      'profile', (select to_jsonb(p) from public.users p where p.id = u.id),
      'publicProfile', (select to_jsonb(p) - 'user_id' from public.profiles p where p.user_id = u.id),
      'roles', (select coalesce(jsonb_agg(r.role), '[]') from public.user_roles r where r.user_id = u.id),
      'deletion', (select to_jsonb(d) from public.account_deletions d where d.user_id = u.id),
      'ban', (select to_jsonb(b) - 'user_id' from public.account_bans b where b.user_id = u.id)
    ),
    'identities', (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from auth.identities i where i.user_id = u.id),
    'sessions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'createdAt', s.created_at, 'updatedAt', s.updated_at, 'ip', s.ip, 'userAgent', s.user_agent
      ) order by s.created_at), '[]')
      from auth.sessions s where s.user_id = u.id
    ),
    'signInHistory', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'at', a.created_at, 'action', a.payload ->> 'action', 'ip', nullif(a.ip_address, '')
      ) order by a.created_at), '[]')
      from auth.audit_log_entries a where a.payload ->> 'actor_id' = u.id::text
    ),
    'worlds', (
      select coalesce(jsonb_agg(to_jsonb(w) || jsonb_build_object(
        'moderation_note', (select n.note from public.moderation_notes n where n.world_id = w.id),
        'characterCategories', (
          select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]')
          from public.character_categories x where x.world_id = w.id
        ),
        'characters', (
          select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('secondaryCategories', (
            select coalesce(jsonb_agg(l.character_category_id), '[]')
            from public.character_categories_links l where l.character_id = x.id
          )) order by x.id), '[]')
          from public.characters x where x.world_id = w.id
        ),
        'calendars', (
          select coalesce(jsonb_agg((to_jsonb(c) - 'reviewed_by') || jsonb_build_object(
            'moderation_note', (select n.note from public.moderation_notes n where n.calendar_id = c.id),
            'months', (
              select coalesce(jsonb_agg(to_jsonb(x) order by x.position), '[]')
              from public.calendar_months x where x.calendar_id = c.id
            ),
            'moons', (
              select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]')
              from public.calendar_moons x where x.calendar_id = c.id
            ),
            'categories', (
              select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]')
              from public.calendar_event_categories x where x.calendar_id = c.id
            ),
            'events', (
              select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('moderation_note', (
                select n.note from public.moderation_notes n where n.event_id = x.id
              ), 'secondaryCategories', (
                select coalesce(jsonb_agg(l.calendar_event_category_id), '[]')
                from public.calendar_event_categories_links l where l.calendar_event_id = x.id
              )) order by x.id), '[]')
              from public.calendar_events x where x.calendar_id = c.id
            )
          ) order by c.id), '[]')
          from public.calendars c where c.world_id = w.id
        )
      ) order by w.id), '[]')
      from public.worlds w where w.gm_id = u.id
    ),
    'joinedWorlds', (
      select coalesce(jsonb_agg(jsonb_build_object('worldId', p.world_id, 'joinedAt', p.joined_at)), '[]')
      from public.world_players p where p.player_id = u.id
    ),
    'reportsSent', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'target', r.target, 'targetId', r.target_id, 'reason', r.reason, 'details', r.details,
        'status', r.status, 'createdAt', r.created_at
      ) order by r.id), '[]')
      from public.content_reports r where r.reporter_id = u.id
    ),
    'moderationDecisions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'action', m.action, 'target', m.target, 'targetId', m.target_id, 'note', m.note,
        'banReasons', m.ban_reasons, 'banExpiresAt', m.ban_expires_at, 'removedName', m.removed_name,
        'createdAt', m.created_at
      ) order by m.id), '[]')
      from public.moderation_actions m
      where m.action <> 'dismiss' and (
        m.owner_id = u.id
        or m.world_id in (select w.id from public.worlds w where w.gm_id = u.id)
      )
    )
  )
  from auth.users u
  where u.id = auth.uid()
$$;

alter policy "Allow owners to read the history of their content" on public.moderation_actions
  using (
    action = 'request_review'
    and actor_id = (select auth.uid())
    and exists (
      select 1 from public.worlds w
      where w.id = moderation_actions.world_id and w.gm_id = (select auth.uid())
    )
  );

revoke update (moderation_note) on public.worlds from authenticated;
revoke update (moderation_note, reviewed_by) on public.calendars from authenticated;
revoke update (moderation_note) on public.calendar_events from authenticated;
