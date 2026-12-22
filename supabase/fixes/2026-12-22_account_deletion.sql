/**
 * Closing and erasing accounts, for databases created before 2026-12-22: the account_deletions
 * table, what a closed account hides, the owner of reported or moderated content, the export of
 * a person's data, and the hourly jobs that erase due accounts and orphaned banner files. Also
 * removes create_user(), which let anyone create accounts, and leftover moderator policies.
 * Same definitions as supabase/migrations/01_base.sql, 02_users_and_roles.sql, 03_worlds.sql,
 * 07_moderation.sql and 08_accounts.sql.
 * Safe to run more than once, as the postgres user, after 2026-12-22_moderation_realtime.sql.
 */
begin;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

alter table public.users drop constraint if exists users_id_fkey;
alter table public.users add constraint users_id_fkey
  foreign key (id) references auth.users on delete cascade;

drop function if exists public.create_user(text);

create or replace function public.account_deletion_days()
returns int
language sql
immutable
set search_path = ''
as $$ select 14 $$;

create table if not exists public.account_deletions (
  user_id         uuid primary key default auth.uid() references public.users on delete cascade,
  requested_at    timestamptz not null default now(),
  due_at          timestamptz not null default now() + make_interval(days => public.account_deletion_days())
);
create index if not exists account_deletions_due_at_idx on public.account_deletions (due_at);
alter table public.account_deletions enable row level security;
revoke all on public.account_deletions from anon;
revoke insert, update on public.account_deletions from authenticated;
grant insert (user_id) on public.account_deletions to authenticated;

drop policy if exists "Allow users to see their account deletion" on public.account_deletions;
create policy "Allow users to see their account deletion" on public.account_deletions
  for select to authenticated using ( user_id = (select auth.uid()) );
drop policy if exists "Allow users to close their account" on public.account_deletions;
create policy "Allow users to close their account" on public.account_deletions
  for insert to authenticated with check ( user_id = (select auth.uid()) );
drop policy if exists "Allow users to restore their account" on public.account_deletions;
create policy "Allow users to restore their account" on public.account_deletions
  for delete to authenticated using ( user_id = (select auth.uid()) );

create or replace function public.is_account_closing(account uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.account_deletions d where d.user_id = account)
$$;

drop policy if exists "Allow public access to published worlds" on public.worlds;
create policy "Allow public access to published worlds" on public.worlds
    for select
    to authenticated, anon
    using (state = 'published' and moderation_hidden_at is null and not public.is_account_closing(gm_id));

alter table public.content_reports
  add column if not exists owner_id uuid references public.users on delete cascade;
alter table public.moderation_actions
  add column if not exists owner_id uuid references public.users on delete cascade;
create index if not exists content_reports_owner_idx on public.content_reports (owner_id);
create index if not exists moderation_actions_owner_idx on public.moderation_actions (owner_id);

update public.content_reports r set owner_id = w.gm_id
from public.worlds w
where w.id = r.world_id and r.owner_id is null and w.gm_id is not null;
update public.moderation_actions m set owner_id = w.gm_id
from public.worlds w
where w.id = m.world_id and m.owner_id is null and w.gm_id is not null;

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
  select * into item from public.moderation_item(new.target, new.target_id);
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
      reviewed_by = auth.uid(),
      review_requested_at = null,
      moderation_note = case when c.moderation_hidden_at is null then null else c.moderation_note end
    where c.id = item_id;
  elsif chosen_action = 'reject' then
    update public.calendars c set
      review_status = 'rejected',
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      review_requested_at = null,
      moderation_note = action_note
    where c.id = item_id;
  elsif chosen_action = 'hide' then
    execute format(
      'update public.%I set moderation_hidden_at = coalesce(moderation_hidden_at, now()), '
      'moderation_note = $2, review_requested_at = null where id = $1',
      item_table
    ) using item_id, action_note;
  elsif chosen_action = 'restore' then
    execute format(
      'update public.%I set moderation_hidden_at = null, moderation_note = %s, '
      'review_requested_at = null where id = $1 '
      'and (moderation_hidden_at is not null or review_requested_at is not null)',
      item_table,
      case when item_target = 'calendar'
        then 'case when review_status = ''rejected'' then moderation_note end'
        else 'null'
      end
    ) using item_id;
  else
    execute format(
      'update public.%I set review_requested_at = null where id = $1 and review_requested_at is not null',
      item_table
    ) using item_id;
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

  insert into public.moderation_actions (action, target, target_id, world_id, calendar_id, event_id, owner_id)
  values (
    'request_review', item_target, item_id, item.world_id, item.calendar_id, item.event_id, item.owner_id
  )
  returning * into result;
  return result;
end;
$$;

drop policy if exists "Allow owners to log their review requests" on public.moderation_actions;
create policy "Allow owners to log their review requests" on public.moderation_actions
  for insert
  to authenticated
  with check (
    action = 'request_review'
    and note is null
    and actor_id = (select auth.uid())
    and owner_id = (select auth.uid())
    and exists (
      select 1
      from public.worlds w
      where w.id = moderation_actions.world_id
      and w.gm_id = (select auth.uid())
    )
  );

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
      (state = 'published' and not public.is_account_closing(gm_id))
      or exists (
        select 1
        from public.content_reports r
        where r.target = 'world' and r.target_id = worlds.id
      )
      or moderation_hidden_at is not null
      or review_requested_at is not null
    )
  );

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
    )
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

create or replace function public.purge_closed_accounts()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid;
  purged int := 0;
begin
  for account in
    select d.user_id from public.account_deletions d
    where d.due_at <= now()
    order by d.due_at
    for update skip locked
  loop
    begin
      delete from public.content_reports r
      where (r.reporter_id = account and r.status <> 'open')
        or r.owner_id = account
        or r.world_id in (select w.id from public.worlds w where w.gm_id = account);
      delete from public.moderation_actions m
      where m.owner_id = account
        or m.world_id in (select w.id from public.worlds w where w.gm_id = account);
      delete from auth.audit_log_entries a
      where a.payload ->> 'actor_id' = account::text
        or a.payload -> 'traits' ->> 'user_id' = account::text;
      delete from auth.flow_state f where f.user_id = account;
      delete from auth.users u where u.id = account;
      purged := purged + 1;
    exception when others then
      raise warning 'account % could not be erased: %', account, sqlerrm;
    end;
  end loop;
  return purged;
end;
$$;

create or replace function public.purge_orphaned_banners()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  secret text;
  file text;
  sent int := 0;
begin
  select s.decrypted_secret into base from vault.decrypted_secrets s where s.name = 'project_url';
  select s.decrypted_secret into secret from vault.decrypted_secrets s where s.name = 'secret_key';
  for file in
    select o.name from storage.objects o
    where o.bucket_id = 'world-banners'
      and not exists (
        select 1 from public.worlds w where w.id::text = (storage.foldername(o.name))[1]
      )
    order by o.created_at
    limit 200
  loop
    if base is null or secret is null then
      raise exception 'Vault secrets project_url and secret_key are needed to delete banner files';
    end if;
    perform net.http_delete(
      url := base || '/storage/v1/object/world-banners/' || file,
      headers := jsonb_build_object('apikey', secret)
    );
    sent := sent + 1;
  end loop;
  return sent;
end;
$$;

revoke execute on function public.account_overview, public.export_account from public, anon;
revoke execute on function public.purge_closed_accounts, public.purge_orphaned_banners
  from public, anon, authenticated;
grant execute on function public.purge_closed_accounts, public.purge_orphaned_banners to service_role;

select cron.schedule('purge-closed-accounts', '0 * * * *', 'select public.purge_closed_accounts()');
select cron.schedule('purge-orphaned-banners', '10 * * * *', 'select public.purge_orphaned_banners()');

commit;
