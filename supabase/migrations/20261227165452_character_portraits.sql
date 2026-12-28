alter table public.characters
  add column portrait_path text,
  add constraint characters_portrait_path_check check (
    portrait_path is null or (split_part(portrait_path, '/', 1) = id::text and char_length(portrait_path) <= 128)
  );
grant update (portrait_path) on public.characters to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('character-portraits', 'character-portraits', true, 1048576, array['image/webp', 'image/jpeg', 'image/png']);

create function private.portrait_count(character_folder text)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects o
  where o.bucket_id = 'character-portraits' and starts_with(o.name, character_folder || '/')
$$;
create function private.account_portrait_count(account uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects o
  where o.bucket_id = 'character-portraits' and o.owner_id = account::text
$$;

create policy "Allow GMs to see their characters' portraits" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'character-portraits' and exists (
      select 1 from public.characters c join public.worlds w on w.id = c.world_id
      where c.id::text = (storage.foldername(objects.name))[1] and w.gm_id = (select auth.uid())
    )
  );
create policy "Allow GMs to add portraits to their characters" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'character-portraits'
    and private.is_banner_name(objects.name)
    and private.portrait_count((storage.foldername(objects.name))[1]) < 3
    and private.account_portrait_count((select auth.uid())) < 1000
    and exists (
      select 1 from public.characters c join public.worlds w on w.id = c.world_id
      where c.id::text = (storage.foldername(objects.name))[1] and w.gm_id = (select auth.uid())
    )
  );
create policy "Allow GMs to delete their characters' portraits" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'character-portraits' and exists (
      select 1 from public.characters c join public.worlds w on w.id = c.world_id
      where c.id::text = (storage.foldername(objects.name))[1] and w.gm_id = (select auth.uid())
    )
  );
create policy "Banned accounts cannot add portraits" on storage.objects
  as restrictive for insert to authenticated
  with check ( bucket_id <> 'character-portraits' or (select public.can_post()) );

create function public.purge_orphaned_portraits()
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
    left join public.characters c on c.id::text = (storage.foldername(o.name))[1]
    where o.bucket_id = 'character-portraits'
      and private.is_banner_name(o.name)
      and (
        c.id is null
        or (o.created_at < now() - interval '1 day' and c.portrait_path is distinct from o.name)
      )
    order by o.created_at
    limit 200
  loop
    if base is null or secret is null then
      raise exception 'Vault secrets project_url and secret_key are needed to delete portrait files';
    end if;
    perform net.http_delete(
      url := base || '/storage/v1/object/character-portraits/' || file,
      headers := jsonb_build_object('apikey', secret)
    );
    sent := sent + 1;
  end loop;
  return sent;
end;
$$;
revoke execute on function public.purge_orphaned_portraits from public, anon, authenticated;
grant execute on function public.purge_orphaned_portraits to service_role;
select cron.schedule('purge-orphaned-portraits', '20 * * * *', 'select public.purge_orphaned_portraits()');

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
    'portraits', (
      select count(*) from public.characters x join my_worlds w on w.id = x.world_id
      where x.portrait_path is not null
    ),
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
        'moderation_note', (select n.note from public.moderation_notes n where n.world_id = w.id),
        'characterCategories', (
          select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]')
          from public.character_categories x where x.world_id = w.id
        ),
        'characters', (
          select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('secondaryCategories', (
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
