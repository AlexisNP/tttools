alter table public.characters
  add column moderation_hidden_at timestamptz,
  add column review_requested_at timestamptz;
grant update (moderation_hidden_at, review_requested_at) on public.characters to authenticated;

alter table public.content_reports
  drop constraint content_reports_target_check,
  add column character_id bigint references public.characters on delete set null,
  add constraint content_reports_target_check check (case target
    when 'world' then target_id is not null and (world_id is null or world_id = target_id)
    when 'calendar' then target_id is not null and (calendar_id is null or calendar_id = target_id)
    when 'event' then target_id is not null and (event_id is null or event_id = target_id)
    when 'character' then target_id is not null and (character_id is null or character_id = target_id)
    else num_nonnulls(target_id, world_id, calendar_id, event_id, character_id) = 0 and owner_id is not null
  end);
alter table public.moderation_actions
  drop constraint moderation_actions_target_check,
  add column character_id bigint references public.characters on delete set null,
  add constraint moderation_actions_target_check check (case target
    when 'world' then target_id is not null and (world_id is null or world_id = target_id)
    when 'calendar' then target_id is not null and (calendar_id is null or calendar_id = target_id)
    when 'event' then target_id is not null and (event_id is null or event_id = target_id)
    when 'character' then target_id is not null and (character_id is null or character_id = target_id)
    else num_nonnulls(target_id, world_id, calendar_id, event_id, character_id) = 0 and owner_id is not null
  end);
alter table public.moderation_notes
  drop constraint moderation_notes_target_check,
  add column character_id bigint unique references public.characters on delete cascade,
  add constraint moderation_notes_target_check
    check (num_nonnulls(world_id, calendar_id, event_id, character_id) = 1);
grant insert (character_id) on public.content_reports, public.moderation_actions, public.moderation_notes
  to authenticated;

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
    elsif tg_table_name in ('calendars', 'characters') then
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

create trigger moderation_guard before insert or update on public.characters
  for each row execute procedure public.guard_moderation_columns();

create function private.touch_character()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.characters c set updated_at = now()
  where c.id = case when tg_op = 'DELETE' then old.character_id else new.character_id end;
  return null;
end;
$$;
create trigger touch_character after insert or update or delete on public.character_sections
  for each row execute function private.touch_character();

drop function public.moderation_item(public.report_target, bigint);
create function public.moderation_item(item_target public.report_target, item_id bigint)
returns table (
  world_id bigint,
  calendar_id bigint,
  event_id bigint,
  character_id bigint,
  owner_id uuid,
  hidden_at timestamptz,
  review_status public.review_status,
  review_requested_at timestamptz,
  snapshot jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select w.id, null::bigint, null::bigint, null::bigint, w.gm_id, w.moderation_hidden_at, null::public.review_status,
    w.review_requested_at, jsonb_build_object('name', w.name, 'description', w.description)
  from public.worlds w
  where item_target = 'world' and w.id = item_id
  union all
  select c.world_id, c.id, null::bigint, null::bigint, w.gm_id, c.moderation_hidden_at, c.review_status,
    c.review_requested_at, jsonb_build_object('name', c.name, 'world', w.name)
  from public.calendars c
  left join public.worlds w on w.id = c.world_id
  where item_target = 'calendar' and c.id = item_id
  union all
  select c.world_id, e.calendar_id, e.id, null::bigint, w.gm_id, e.moderation_hidden_at, null::public.review_status,
    e.review_requested_at, jsonb_build_object(
      'title', e.title, 'description', e.description, 'location', e.location, 'wiki', e.wiki
    )
  from public.calendar_events e
  left join public.calendars c on c.id = e.calendar_id
  left join public.worlds w on w.id = c.world_id
  where item_target = 'event' and e.id = item_id
  union all
  select x.world_id, null::bigint, null::bigint, x.id, w.gm_id, x.moderation_hidden_at, null::public.review_status,
    x.review_requested_at, jsonb_build_object(
      'name', x.name, 'description', x.description, 'wiki', x.wiki, 'sections', (
        select coalesce(
          jsonb_agg(jsonb_build_object('title', s.title, 'content', s.content) order by s.position, s.id), '[]'
        )
        from public.character_sections s where s.character_id = x.id and not s.hidden
      )
    )
  from public.characters x
  left join public.worlds w on w.id = x.world_id
  where item_target = 'character' and x.id = item_id
$$;

create or replace function public.prepare_content_report()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item record;
  checked boolean := current_user in ('authenticated', 'anon');
begin
  if new.target = 'account' then
    select null::bigint as world_id, null::bigint as calendar_id, null::bigint as event_id,
      null::bigint as character_id,
      p.user_id as owner_id, jsonb_build_object('name', p.name) as snapshot
    into item from public.profiles p where p.user_id = new.owner_id;
  else
    select * into item from public.moderation_item(new.target, new.target_id);
  end if;
  if not found then
    raise exception 'report_target_not_found' using errcode = 'P0002';
  end if;

  if checked then
    if item.owner_id = auth.uid() then
      raise exception 'report_own_content' using errcode = '42501';
    end if;
    if (
      select count(*) from public.content_reports r
      where r.reporter_id = auth.uid() and r.created_at > now() - interval '24 hours'
    ) >= 10 then
      raise exception 'report_limit' using errcode = '54000';
    end if;
    new.status := 'open';
    new.created_at := now();
    new.resolved_at := null;
    new.resolved_by := null;
  end if;

  new.world_id := item.world_id;
  new.calendar_id := item.calendar_id;
  new.event_id := item.event_id;
  new.character_id := item.character_id;
  new.owner_id := item.owner_id;
  new.snapshot := item.snapshot;
  new.details := nullif(btrim(new.details), '');
  return new;
end;
$$;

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
    when 'character' then 'characters'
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
      or (item_target = 'event' and n.event_id = item_id)
      or (item_target = 'character' and n.character_id = item_id);
  end if;
  if chosen_action in ('hide', 'reject') then
    insert into public.moderation_notes (world_id, calendar_id, event_id, character_id, note)
    values (
      case when item_target = 'world' then item_id end,
      case when item_target = 'calendar' then item_id end,
      case when item_target = 'event' then item_id end,
      case when item_target = 'character' then item_id end,
      action_note
    );
  end if;

  update public.content_reports r set
    status = case when chosen_action = 'dismiss' then 'dismissed' else 'resolved' end::public.report_status,
    resolved_at = now(),
    resolved_by = auth.uid()
  where r.target = item_target and r.target_id = item_id and r.status = 'open';

  insert into public.moderation_actions
    (action, target, target_id, world_id, calendar_id, event_id, character_id, owner_id, note)
  values (
    chosen_action, item_target, item_id, item.world_id, item.calendar_id, item.event_id,
    item.character_id,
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

create or replace function public.request_review(item_target public.report_target, item_id bigint)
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
    when 'character' then 'characters'
    else 'calendar_events'
  end;
begin
  select * into item from public.moderation_item(item_target, item_id);
  if not found or item.owner_id is distinct from auth.uid() then
    raise exception 'target_not_found' using errcode = 'P0002';
  end if;
  if item.review_requested_at is not null then
    raise exception 'review_already_requested' using errcode = '22023';
  end if;
  if item.hidden_at is null and item.review_status is distinct from 'rejected' then
    raise exception 'review_not_needed' using errcode = '22023';
  end if;

  execute format('update public.%I set review_requested_at = now() where id = $1', item_table)
    using item_id;

  insert into public.moderation_actions
    (action, target, target_id, world_id, calendar_id, event_id, character_id, owner_id)
  values (
    'request_review', item_target, item_id, item.world_id, item.calendar_id, item.event_id,
    item.character_id, item.owner_id
  )
  returning * into result;
  return result;
end;
$$;

create function public.moderation(public.characters)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when $1.moderation_hidden_at is null and $1.review_requested_at is null
      then null
    when exists (select 1 from public.worlds w where w.id = $1.world_id and w.gm_id = auth.uid())
      or public.can_moderate()
      then jsonb_build_object(
        'hiddenAt', $1.moderation_hidden_at,
        'note', (select n.note from public.moderation_notes n where n.character_id = $1.id),
        'reviewRequestedAt', $1.review_requested_at
      )
  end
$$;

create function private.owns_moderated_content(
  in_world bigint, in_calendar bigint, in_event bigint, in_character bigint
)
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
      ),
      (select x.world_id from public.characters x where x.id = in_character)
    )
  )
$$;
alter policy "Allow owners to read the notes on their content" on public.moderation_notes
  using ( private.owns_moderated_content(world_id, calendar_id, event_id, character_id) );
drop function private.owns_moderated_content(bigint, bigint, bigint);

alter policy "Allow public access to characters of published worlds" on public.characters
  using (
    not hidden and moderation_hidden_at is null and exists (
      select 1 from public.worlds w where w.id = characters.world_id and w.state = 'published'
    )
  );
alter policy "Allow public access to the sections of public characters" on public.character_sections
  using (
    not hidden and exists (
      select 1 from public.characters c
      join public.worlds w on w.id = c.world_id
      where c.id = character_sections.character_id and not c.hidden
        and c.moderation_hidden_at is null and w.state = 'published'
    )
  );
create policy "Allow moderators to read reported or moderated characters" on public.characters
  for select to authenticated
  using (
    (select public.can_moderate())
    and (
      moderation_hidden_at is not null
      or review_requested_at is not null
      or exists (
        select 1 from public.content_reports r
        where r.target = 'character' and r.target_id = characters.id
      )
    )
  );
create policy "Allow moderators to update characters" on public.characters
  for update to authenticated
  using ( (select public.can_moderate()) )
  with check ( (select public.can_moderate()) );
create policy "Allow moderators to read the sections others can see" on public.character_sections
  for select to authenticated
  using (
    not hidden and (select public.can_moderate()) and exists (
      select 1 from public.characters c where c.id = character_sections.character_id
    )
  );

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
          select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('moderation_note', (
            select n.note from public.moderation_notes n where n.character_id = x.id
          ), 'secondaryCategories', (
            select coalesce(jsonb_agg(l.character_category_id), '[]')
            from public.character_categories_links l where l.character_id = x.id
          ), 'hiddenDates', (
            select to_jsonb(h) - 'character_id' from public.character_hidden_dates h where h.character_id = x.id
          ), 'sections', (
            select coalesce(jsonb_agg(to_jsonb(s) - 'character_id' order by s.position, s.id), '[]')
            from public.character_sections s where s.character_id = x.id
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
