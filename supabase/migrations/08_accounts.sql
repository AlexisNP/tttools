/**
 * ACCOUNTS
 * What a closed account loses after its 14 days: the counts shown before closing, the export of
 * everything stored about a person, the erasure of due accounts and of orphaned banner files,
 * and the two hourly jobs that run them. The account_deletions table is in 02_users_and_roles.
 */
create function public.account_overview()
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

create function public.export_account()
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

create function public.purge_closed_accounts()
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

create function public.purge_orphaned_banners()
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
