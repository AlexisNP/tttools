/**
 * Public profiles, precise report reasons and reports on accounts, for databases created before
 * 2026-12-22: the profiles table, with one row for each existing account, the new reasons, the
 * account as a target of reports and of the moderation history, and moderate_account(),
 * where moderators cannot decide about their own account.
 * Same definitions as supabase/migrations/01_base.sql, 02_users_and_roles.sql, 03_worlds.sql,
 * 07_moderation.sql and 08_accounts.sql.
 * Safe to run more than once, as the postgres user, with psql, after
 * 2026-12-22_account_deletion.sql and 2026-12-22_moderation_realtime.sql.
 */
alter type public.report_reason add value if not exists 'insults';
alter type public.report_reason add value if not exists 'harassment';
alter type public.report_reason add value if not exists 'threats';
alter type public.report_reason add value if not exists 'impersonation';
alter type public.report_reason add value if not exists 'racism';
alter type public.report_reason add value if not exists 'antisemitism';
alter type public.report_reason add value if not exists 'homophobia';
alter type public.report_reason add value if not exists 'transphobia';
alter type public.report_reason add value if not exists 'misogyny';
alter type public.report_reason add value if not exists 'extremism';
alter type public.report_target add value if not exists 'account';
alter type public.moderation_action add value if not exists 'remove_name';

begin;

create table if not exists public.profiles (
  user_id         uuid primary key references public.users on delete cascade,
  name            text,
  name_removed_at timestamptz,
  constraint profiles_name_check check (
    name is null
    or (char_length(name) between 2 and 40 and name = btrim(name) and strpos(name, '@') = 0)
  )
);
insert into public.profiles (user_id) select u.id from public.users u on conflict do nothing;
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select (user_id, name) on public.profiles to anon, authenticated;
grant update (name) on public.profiles to authenticated;

create or replace function public.track_removed_name()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.name is not null then
    new.name_removed_at := null;
  elsif old.name is not null and new.user_id is distinct from auth.uid() then
    new.name_removed_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists track_removed_name on public.profiles;
create trigger track_removed_name before update on public.profiles
  for each row execute procedure public.track_removed_name();

drop policy if exists "Allow public access to profiles" on public.profiles;
create policy "Allow public access to profiles" on public.profiles
  for select to anon, authenticated using (
    not public.is_account_closing(user_id)
    and (
      name is not null
      or exists (
        select 1 from public.worlds w
        where w.gm_id = profiles.user_id and w.state = 'published' and w.moderation_hidden_at is null
      )
    )
  );
drop policy if exists "Allow users to see their profile" on public.profiles;
create policy "Allow users to see their profile" on public.profiles
  for select to authenticated using ( user_id = (select auth.uid()) );
drop policy if exists "Allow moderators to read profiles" on public.profiles;
create policy "Allow moderators to read profiles" on public.profiles
  for select to authenticated using ( (select public.can_moderate()) );
drop policy if exists "Allow users to change their name" on public.profiles;
create policy "Allow users to change their name" on public.profiles
  for update to authenticated
  using ( user_id = (select auth.uid()) ) with check ( user_id = (select auth.uid()) );
drop policy if exists "Allow moderators to remove names" on public.profiles;
create policy "Allow moderators to remove names" on public.profiles
  for update to authenticated
  using ( (select public.can_moderate()) ) with check ( (select public.can_moderate()) and name is null );

create or replace function public.my_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name,
    'nameRemoved', p.name_removed_at is not null,
    'hasPublicWorld', exists (
      select 1 from public.worlds w
      where w.gm_id = p.user_id and w.state = 'published' and w.moderation_hidden_at is null
    )
  )
  from public.profiles p where p.user_id = auth.uid()
$$;
revoke execute on function public.my_profile from public, anon;

create or replace function public.handle_new_user()
returns trigger as $$
declare is_admin boolean;
begin
  insert into public.users (id, username)
  values (new.id, new.email);
  insert into public.user_roles (role, user_id)
  values ('user', new.id);
  insert into public.profiles (user_id)
  values (new.id);

  return new;
end;
$$ language plpgsql security definer set search_path = auth, public;

create or replace function public.author_name(public.worlds)
returns text language sql stable security invoker set search_path = '' as $$
  select p.name from public.profiles p where p.user_id = $1.gm_id
$$;

alter table public.content_reports alter column target_id drop not null;
alter table public.content_reports drop constraint if exists content_reports_target_check;
alter table public.content_reports add constraint content_reports_target_check check (case target
  when 'world' then target_id is not null and (world_id is null or world_id = target_id)
  when 'calendar' then target_id is not null and (calendar_id is null or calendar_id = target_id)
  when 'event' then target_id is not null and (event_id is null or event_id = target_id)
  else num_nonnulls(target_id, world_id, calendar_id, event_id) = 0 and owner_id is not null
end);
create unique index if not exists content_reports_open_account_unique on public.content_reports (reporter_id, owner_id)
  where status = 'open' and target = 'account';

alter table public.moderation_actions alter column target_id drop not null;
alter table public.moderation_actions drop constraint if exists moderation_actions_target_check;
alter table public.moderation_actions add constraint moderation_actions_target_check check (case target
  when 'world' then target_id is not null and (world_id is null or world_id = target_id)
  when 'calendar' then target_id is not null and (calendar_id is null or calendar_id = target_id)
  when 'event' then target_id is not null and (event_id is null or event_id = target_id)
  else num_nonnulls(target_id, world_id, calendar_id, event_id) = 0 and owner_id is not null
end);
alter table public.moderation_actions drop constraint if exists moderation_actions_account_check;
alter table public.moderation_actions add constraint moderation_actions_account_check check (
  case when target = 'account' then action in ('dismiss', 'remove_name') else action <> 'remove_name' end
);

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
  new.owner_id := item.owner_id;
  new.snapshot := item.snapshot;
  new.details := nullif(btrim(new.details), '');
  return new;
end;
$$;

drop policy if exists "Allow moderators to update reports" on public.content_reports;
create policy "Allow moderators to update reports" on public.content_reports
  for update
  to authenticated
  using (
    (select public.can_moderate())
    and (target <> 'account' or owner_id is distinct from (select auth.uid()))
  )
  with check ( (select public.can_moderate()) );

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

  insert into public.moderation_actions (action, target, owner_id, note)
  values (chosen_action, 'account', account,
    case when chosen_action = 'remove_name' then removed else nullif(btrim(action_note), '') end)
  returning * into result;
  return result;
end;
$$;
revoke execute on function public.moderate_account from public, anon;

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
      'deletion', (select to_jsonb(d) from public.account_deletions d where d.user_id = u.id)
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
