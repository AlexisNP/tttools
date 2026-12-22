/**
 * Account bans, for databases created before 2026-12-23: the account_bans table, what a ban hides
 * and refuses, ban_account() and unban_account(), who may use them, the ban in the moderation
 * history, in the account overview and in the export, and the private schema.
 * Same definitions as supabase/migrations/01_base.sql, 02_users_and_roles.sql, 03_worlds.sql,
 * 07_moderation.sql and 08_accounts.sql.
 * Safe to run more than once, as the postgres user, with psql, after
 * 2026-12-22_profiles_and_reports.sql. Run it again if that script is run again later: it holds
 * older versions of some of these definitions.
 */
alter type public.app_permission add value if not exists 'users.ban.temporary' before 'content.moderate';
alter type public.moderation_action add value if not exists 'ban';
alter type public.moderation_action add value if not exists 'unban';

begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create or replace function public.valid_ban_reasons(reasons public.report_reason[])
returns boolean language sql immutable set search_path = '' as $$
  select cardinality(reasons) > 0
    and array_position(reasons, null) is null
    and not ('other' = any(reasons))
$$;

create table if not exists public.account_bans (
  user_id         uuid primary key references public.users on delete cascade,
  reasons         report_reason[] not null,
  note            text,
  expires_at      timestamptz,
  created_at      timestamptz not null default now(),
  constraint account_bans_reasons_check check (public.valid_ban_reasons(reasons)),
  constraint account_bans_note_check check (
    (note is null or char_length(note) <= 4000)
    and (note is not null or reasons = array['spam']::public.report_reason[])
  )
);
alter table public.account_bans enable row level security;
revoke all on public.account_bans from anon, authenticated;
grant select, insert, update, delete on public.account_bans to authenticated;

create or replace function public.max_ban_days()
returns int language sql immutable set search_path = '' as $$ select 90 $$;

create or replace function private.is_account_banned(account uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.account_bans b
    where b.user_id = account and (b.expires_at is null or b.expires_at > now())
  )
$$;
create or replace function private.is_staff(account uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = account and r.role in ('moderator', 'admin', 'sa')
  )
$$;
create or replace function public.can_post()
returns boolean language sql stable security invoker set search_path = '' as $$
  select not private.is_account_banned(auth.uid())
$$;
create or replace function public.can_set_ban(ban_expires_at timestamptz)
returns boolean language sql stable security invoker set search_path = '' as $$
  select public.authorize('users.ban') or (
    ban_expires_at is not null
    and ban_expires_at <= now() + make_interval(days => public.max_ban_days())
    and public.authorize('users.ban.temporary')
  )
$$;

drop policy if exists "Allow users to see their ban" on public.account_bans;
create policy "Allow users to see their ban" on public.account_bans
  for select to authenticated using ( user_id = (select auth.uid()) );
drop policy if exists "Allow moderators to read bans" on public.account_bans;
create policy "Allow moderators to read bans" on public.account_bans
  for select to authenticated using ( (select public.can_moderate()) );
drop policy if exists "Allow moderators to ban accounts" on public.account_bans;
create policy "Allow moderators to ban accounts" on public.account_bans
  for insert to authenticated with check (
    public.can_set_ban(expires_at) and user_id <> (select auth.uid()) and not private.is_staff(user_id)
  );
drop policy if exists "Allow moderators to change bans" on public.account_bans;
create policy "Allow moderators to change bans" on public.account_bans
  for update to authenticated
  using ( public.can_set_ban(expires_at) and user_id <> (select auth.uid()) )
  with check (
    public.can_set_ban(expires_at) and user_id <> (select auth.uid()) and not private.is_staff(user_id)
  );
drop policy if exists "Allow moderators to lift bans" on public.account_bans;
create policy "Allow moderators to lift bans" on public.account_bans
  for delete to authenticated
  using ( public.can_set_ban(expires_at) and user_id <> (select auth.uid()) );

drop policy if exists "Allow public access to published worlds" on public.worlds;
create policy "Allow public access to published worlds" on public.worlds
  for select
  to authenticated, anon
  using (
    state = 'published' and moderation_hidden_at is null
    and not public.is_account_closing(gm_id) and not private.is_account_banned(gm_id)
  );

drop policy if exists "Allow public access to profiles" on public.profiles;
create policy "Allow public access to profiles" on public.profiles
  for select to anon, authenticated using (
    not public.is_account_closing(user_id)
    and not private.is_account_banned(user_id)
    and (
      name is not null
      or exists (
        select 1 from public.worlds w
        where w.gm_id = profiles.user_id and w.state = 'published' and w.moderation_hidden_at is null
      )
    )
  );

insert into public.role_permissions (role, permission) values
  ('moderator', 'content.moderate'),
  ('admin', 'content.moderate'),
  ('sa', 'content.moderate'),
  ('moderator', 'users.ban.temporary'),
  ('admin', 'users.ban.temporary'),
  ('sa', 'users.ban.temporary'),
  ('admin', 'users.ban'),
  ('sa', 'users.ban')
on conflict do nothing;

alter table public.moderation_actions add column if not exists ban_reasons report_reason[];
alter table public.moderation_actions add column if not exists ban_expires_at timestamptz;

alter table public.moderation_actions drop constraint if exists moderation_actions_account_check;
alter table public.moderation_actions add constraint moderation_actions_account_check check (
  case when target = 'account' then action in ('dismiss', 'remove_name', 'ban', 'unban')
    else action not in ('remove_name', 'ban', 'unban') end
  and (action = 'ban') = (ban_reasons is not null)
  and (ban_reasons is null or public.valid_ban_reasons(ban_reasons))
  and (action = 'ban' or ban_expires_at is null)
);

drop policy if exists "Allow moderators to write the history" on public.moderation_actions;
create policy "Allow moderators to write the history" on public.moderation_actions
  for insert
  to authenticated
  with check (
    (select public.can_moderate())
    and action <> 'request_review'
    and actor_id = (select auth.uid())
    and (action <> 'ban' or public.can_set_ban(ban_expires_at))
  );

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
  result public.moderation_actions;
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
  if not public.authorize('users.ban') and (days is null or exists (
    select 1 from public.account_bans b where b.user_id = account and b.expires_at is null
  )) then
    raise exception 'admins_only' using errcode = '42501';
  end if;

  insert into public.account_bans (user_id, reasons, note, expires_at)
  values (account, chosen_reasons, ban_note, until)
  on conflict (user_id) do update set
    reasons = excluded.reasons, note = excluded.note,
    expires_at = excluded.expires_at, created_at = now();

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
  where b.user_id = account and (b.expires_at is null or b.expires_at > now());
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
revoke execute on function public.ban_account, public.unban_account from public, anon;

create or replace function public.owner_banned(public.calendars)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case when public.can_moderate() then exists (
    select 1 from public.worlds w where w.id = $1.world_id and private.is_account_banned(w.gm_id)
  ) end
$$;
create or replace function public.is_staff(public.users)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case when public.can_moderate() then private.is_staff($1.id) end
$$;

drop policy if exists "Banned accounts cannot post" on public.worlds;
create policy "Banned accounts cannot post" on public.worlds
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot post" on public.calendars;
create policy "Banned accounts cannot post" on public.calendars
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot post" on public.calendar_months;
create policy "Banned accounts cannot post" on public.calendar_months
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot post" on public.calendar_moons;
create policy "Banned accounts cannot post" on public.calendar_moons
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot post" on public.calendar_events;
create policy "Banned accounts cannot post" on public.calendar_events
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot post" on public.calendar_event_categories;
create policy "Banned accounts cannot post" on public.calendar_event_categories
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot post" on public.characters;
create policy "Banned accounts cannot post" on public.characters
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot post" on public.content_reports;
create policy "Banned accounts cannot post" on public.content_reports
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot post" on public.profiles;
create policy "Banned accounts cannot post" on public.profiles
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
drop policy if exists "Banned accounts cannot add banners" on storage.objects;
create policy "Banned accounts cannot add banners" on storage.objects
  as restrictive for insert to authenticated
  with check ( bucket_id <> 'world-banners' or (select public.can_post()) );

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
      where b.user_id = auth.uid() and (b.expires_at is null or b.expires_at > now())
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
        'banReasons', m.ban_reasons, 'banExpiresAt', m.ban_expires_at, 'createdAt', m.created_at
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
