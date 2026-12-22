/**
 * One definition for each rule of moderation, for databases created before 2026-12-23: which bans
 * are active, who is staff (from role_permissions), whose profile is public. The names removed by
 * moderators move from the notes of the history to a column of their own.
 * Same definitions as supabase/migrations/02_users_and_roles.sql, 03_worlds.sql, 07_moderation.sql
 * and 08_accounts.sql.
 * Safe to run more than once, as the postgres user, with psql, after
 * 2026-12-23_removed_names_and_ban_dates.sql. Run it again if an older script is run again later:
 * they hold older versions of these functions.
 */
begin;

alter table public.moderation_actions add column if not exists removed_name text;
alter table public.moderation_actions drop constraint if exists moderation_actions_account_check;
update public.moderation_actions set removed_name = note, note = null
where action = 'remove_name' and removed_name is null;
alter table public.moderation_actions add constraint moderation_actions_account_check check (
  case when target = 'account' then action in ('dismiss', 'remove_name', 'ban', 'unban')
    else action not in ('remove_name', 'ban', 'unban') end
  and (action = 'ban') = (ban_reasons is not null)
  and (ban_reasons is null or public.valid_ban_reasons(ban_reasons))
  and (action = 'ban' or ban_expires_at is null)
  and (action = 'remove_name') = (removed_name is not null)
);

create or replace function public.is_active(public.account_bans)
returns boolean language sql stable security invoker set search_path = '' as $$
  select $1.expires_at is null or $1.expires_at > now()
$$;

create or replace function private.is_account_banned(account uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.account_bans b where b.user_id = account and public.is_active(b)
  )
$$;

create or replace function private.is_staff(account uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    join public.role_permissions p on p.role = r.role
    where r.user_id = account and p.permission = 'content.moderate'
  )
$$;

create or replace function public.my_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name,
    'nameRemoved', p.name_removed_at is not null,
    'isPublic', private.has_public_profile(p.user_id)
  )
  from public.profiles p where p.user_id = auth.uid()
$$;

create or replace function public.moderate_account(
  account uuid,
  chosen_action public.moderation_action,
  action_note text default null
)
returns public.moderation_actions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  removed text;
  result public.moderation_actions;
begin
  if not public.can_moderate() then
    raise exception 'moderation_only' using errcode = '42501';
  end if;
  if chosen_action not in ('dismiss', 'remove_name') then
    raise exception 'action_not_allowed' using errcode = '22023';
  end if;
  if account = auth.uid() then
    raise exception 'own_account' using errcode = '22023';
  end if;
  select p.name into removed from public.profiles p where p.user_id = account;
  if not found then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;

  if chosen_action = 'remove_name' then
    if removed is null then
      raise exception 'no_public_name' using errcode = '22023';
    end if;
    update public.profiles p set name = null where p.user_id = account;
  elsif not exists (
    select 1 from public.content_reports r
    where r.target = 'account' and r.owner_id = account and r.status = 'open'
  ) then
    raise exception 'no_open_report' using errcode = '22023';
  end if;

  update public.content_reports r set
    status = case when chosen_action = 'dismiss' then 'dismissed' else 'resolved' end::public.report_status,
    resolved_at = now(),
    resolved_by = auth.uid()
  where r.target = 'account' and r.owner_id = account and r.status = 'open';

  insert into public.moderation_actions (action, target, owner_id, note, removed_name)
  values (chosen_action, 'account', account, nullif(btrim(action_note), ''),
    case when chosen_action = 'remove_name' then removed end)
  returning * into result;
  return result;
end;
$$;

create or replace function private.is_removed_name(account uuid, new_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.moderation_actions m
    where m.owner_id = account
      and lower(regexp_replace(m.removed_name, '\s', '', 'g')) = lower(regexp_replace(new_name, '\s', '', 'g'))
  )
$$;

create or replace function public.ban_account(
  account uuid,
  chosen_reasons public.report_reason[],
  days int,
  ban_note text default null
)
returns public.moderation_actions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_ban public.account_bans;
  result public.moderation_actions;
  since timestamptz := now();
  until timestamptz := now() + make_interval(days => days);
begin
  if not public.authorize('users.ban.temporary') then
    raise exception 'moderation_only' using errcode = '42501';
  end if;
  if days not between 1 and public.max_ban_days() then
    raise exception 'duration_not_allowed' using errcode = '22023';
  end if;
  chosen_reasons := array(select distinct r from unnest(chosen_reasons) r order by r);
  if not public.valid_ban_reasons(chosen_reasons) then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  ban_note := nullif(btrim(ban_note), '');
  if chosen_reasons <> array['spam']::public.report_reason[] and ban_note is null then
    raise exception 'note_required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.users u where u.id = account) then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if account = auth.uid() then
    raise exception 'own_account' using errcode = '22023';
  end if;
  if private.is_staff(account) then
    raise exception 'staff_account' using errcode = '22023';
  end if;
  select * into current_ban from public.account_bans b
  where b.user_id = account and public.is_active(b);
  if found then
    if current_ban.expires_at is null and not public.authorize('users.ban') then
      raise exception 'admins_only' using errcode = '42501';
    end if;
    if current_ban.expires_at is not distinct from current_ban.created_at + make_interval(days => days) then
      since := current_ban.created_at;
      until := current_ban.expires_at;
    end if;
  end if;
  if days is null and not public.authorize('users.ban') then
    raise exception 'admins_only' using errcode = '42501';
  end if;

  insert into public.account_bans (user_id, reasons, note, expires_at, created_at)
  values (account, chosen_reasons, ban_note, until, since)
  on conflict (user_id) do update set
    reasons = excluded.reasons, note = excluded.note,
    expires_at = excluded.expires_at, created_at = excluded.created_at;

  update public.content_reports r set
    status = 'resolved', resolved_at = now(), resolved_by = auth.uid()
  where r.target = 'account' and r.owner_id = account and r.status = 'open';

  insert into public.moderation_actions (action, target, owner_id, note, ban_reasons, ban_expires_at)
  values ('ban', 'account', account, ban_note, chosen_reasons, until)
  returning * into result;
  return result;
end;
$$;

create or replace function public.unban_account(account uuid, ban_note text default null)
returns public.moderation_actions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  result public.moderation_actions;
  until timestamptz;
begin
  if not public.authorize('users.ban.temporary') then
    raise exception 'moderation_only' using errcode = '42501';
  end if;
  if account = auth.uid() then
    raise exception 'own_account' using errcode = '22023';
  end if;
  select b.expires_at into until from public.account_bans b
  where b.user_id = account and public.is_active(b);
  if not found then
    raise exception 'not_banned' using errcode = '22023';
  end if;
  if until is null and not public.authorize('users.ban') then
    raise exception 'admins_only' using errcode = '42501';
  end if;

  delete from public.account_bans b where b.user_id = account;
  insert into public.moderation_actions (action, target, owner_id, note)
  values ('unban', 'account', account, nullif(btrim(ban_note), ''))
  returning * into result;
  return result;
end;
$$;

create or replace function public.account_overview()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with my_worlds as (
    select w.id, w.banner_path from public.worlds w where w.gm_id = auth.uid()
  ), my_calendars as (
    select c.id from public.calendars c join my_worlds w on w.id = c.world_id
  )
  select jsonb_build_object(
    'worlds', (select count(*) from my_worlds),
    'calendars', (select count(*) from my_calendars),
    'events', (select count(*) from public.calendar_events e join my_calendars c on c.id = e.calendar_id),
    'characters', (select count(*) from public.characters x join my_worlds w on w.id = x.world_id),
    'banners', (select count(*) from my_worlds where banner_path is not null),
    'deletionDays', public.account_deletion_days(),
    'deletion', (
      select jsonb_build_object('requestedAt', d.requested_at, 'dueAt', d.due_at)
      from public.account_deletions d where d.user_id = auth.uid()
    ),
    'ban', (
      select jsonb_build_object(
        'reasons', b.reasons, 'note', b.note, 'expiresAt', b.expires_at, 'createdAt', b.created_at
      )
      from public.account_bans b
      where b.user_id = auth.uid() and public.is_active(b)
    ),
    'profile', public.my_profile()
  )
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
              select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('secondaryCategories', (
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

commit;
