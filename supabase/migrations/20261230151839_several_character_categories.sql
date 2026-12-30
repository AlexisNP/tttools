alter table public.characters disable trigger handle_updated_at;
insert into public.character_categories_links (character_id, character_category_id)
select c.id, c.category from public.characters c where c.category is not null
on conflict do nothing;
update public.characters set category = null where category is not null;
alter table public.characters enable trigger handle_updated_at;

create index character_categories_links_character_category_id_idx
  on public.character_categories_links (character_category_id);
create trigger limit_rows_insert after insert on public.character_categories_links referencing new table as added
  for each statement execute function private.limit_rows('character_id', '10');
create trigger limit_rows_update after update on public.character_categories_links referencing new table as added
  for each statement execute function private.limit_rows('character_id', '10');

revoke all on public.character_categories_links from anon, authenticated;
grant select on public.character_categories_links to anon, authenticated;
grant insert (character_id, character_category_id), delete on public.character_categories_links to authenticated;
revoke insert (category), update (category) on public.characters from authenticated;

create function private.has_private_category(target_character bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.character_categories_links l
    join public.character_categories cat on cat.id = l.character_category_id
    where l.character_id = target_character and cat.hidden
  )
$$;
create function private.has_category_of_another_world(target_character bigint, target_world bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.character_categories_links l
    join public.character_categories cat on cat.id = l.character_category_id
    where l.character_id = target_character and cat.world_id <> target_world
  )
$$;

create policy "Allow access to the categories of visible characters" on public.character_categories_links
  for select to anon, authenticated
  using (exists (select 1 from public.characters c where c.id = character_categories_links.character_id));
create policy "Allow GMs to add categories to their characters" on public.character_categories_links
  for insert to authenticated
  with check (
    exists (
      select 1 from public.characters c
      join public.worlds w on w.id = c.world_id
      join public.character_categories cat on cat.world_id = c.world_id
      where c.id = character_categories_links.character_id
        and cat.id = character_categories_links.character_category_id
        and w.gm_id = (select auth.uid())
    )
  );
create policy "Allow GMs to remove categories from their characters" on public.character_categories_links
  for delete to authenticated
  using (
    exists (
      select 1 from public.characters c
      join public.worlds w on w.id = c.world_id
      where c.id = character_categories_links.character_id and w.gm_id = (select auth.uid())
    )
  );
create policy "Banned accounts cannot post" on public.character_categories_links
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

alter policy "Allow public access to characters of published worlds" on public.characters
  using (
    not hidden and moderation_hidden_at is null and exists (
      select 1 from public.worlds w where w.id = characters.world_id and w.state = 'published'
    )
    and not private.has_private_category(id)
  );
alter policy "Allow GMs to add characters to their worlds" on public.characters
  with check (
    exists (
      select 1 from public.worlds w
      where w.id = characters.world_id and w.gm_id = (select auth.uid())
    )
    and (calendar_id is null or exists (
      select 1 from public.calendars c
      where c.id = characters.calendar_id and c.world_id = characters.world_id
    ))
  );
alter policy "Allow GMs to update their characters" on public.characters
  with check (
    exists (
      select 1 from public.worlds w
      where w.id = characters.world_id and w.gm_id = (select auth.uid())
    )
    and (calendar_id is null or exists (
      select 1 from public.calendars c
      where c.id = characters.calendar_id and c.world_id = characters.world_id
    ))
    and not private.has_category_of_another_world(id, world_id)
  );

create or replace function public.update_characters(target_world bigint, character_ids bigint[], changes jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  updated bigint;
  added bigint[];
  removed bigint[];
begin
  select coalesce(array_agg(distinct id::bigint), '{}') into added
  from jsonb_array_elements_text(coalesce(changes -> 'addCategoryIds', '[]')) as id;
  select coalesce(array_agg(distinct id::bigint), '{}') into removed
  from jsonb_array_elements_text(coalesce(changes -> 'removeCategoryIds', '[]')) as id;
  if exists (
    select 1 from unnest(added || removed) as wanted
    where not exists (
      select 1 from public.character_categories cat where cat.id = wanted and cat.world_id = target_world
    )
  ) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  update public.characters c set
    hidden = case when changes ? 'hidden' then (changes ->> 'hidden')::boolean else c.hidden end
  where c.world_id = target_world and c.id = any(character_ids);

  get diagnostics updated = row_count;
  if updated <> (select count(distinct id) from unnest(character_ids) as id) then
    raise exception 'unknown_character' using errcode = '22023';
  end if;

  delete from public.character_categories_links l
  where l.character_id = any(character_ids) and l.character_category_id = any(removed);
  insert into public.character_categories_links (character_id, character_category_id)
  select distinct character_id, category_id
  from unnest(character_ids) as character_id cross join unnest(added) as category_id
  on conflict do nothing;
end
$$;

create or replace function public.save_character(
  details jsonb,
  target_character bigint default null,
  target_world bigint default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved bigint;
  in_world bigint := target_world;
  birth_value json := nullif(details -> 'birth', 'null')::json;
  death_value json := nullif(details -> 'death', 'null')::json;
  birth_hidden boolean := coalesce((details ->> 'hiddenBirth')::boolean, false);
  death_hidden boolean := coalesce((details ->> 'hiddenDeath')::boolean, false);
  category_ids bigint[];
begin
  if target_character is not null then
    select c.world_id into in_world from public.characters c where c.id = target_character;
    if in_world is null then
      raise exception 'character_not_found' using errcode = 'P0002';
    end if;
  end if;
  if details ? 'categoryIds' then
    select coalesce(array_agg(distinct id::bigint), '{}') into category_ids
    from jsonb_array_elements_text(details -> 'categoryIds') as id;
    if (
      select count(*) from public.character_categories cat
      where cat.id = any(category_ids) and cat.world_id = in_world
    ) <> cardinality(category_ids) then
      raise exception 'unknown_category' using errcode = '22023';
    end if;
  end if;

  if target_character is null then
    insert into public.characters
      (name, description, hidden, calendar_id, birth, death, wiki, pronouns, world_id)
    values (
      details ->> 'name', details ->> 'description', (details ->> 'hidden')::boolean,
      (details ->> 'calendarId')::bigint,
      case when not birth_hidden then birth_value end, case when not death_hidden then death_value end,
      details ->> 'wiki', details ->> 'pronouns', target_world
    )
    returning id into saved;
  else
    update public.characters c set
      name = details ->> 'name',
      description = details ->> 'description',
      hidden = (details ->> 'hidden')::boolean,
      calendar_id = (details ->> 'calendarId')::bigint,
      birth = case when not birth_hidden then birth_value end,
      death = case when not death_hidden then death_value end,
      wiki = details ->> 'wiki',
      pronouns = case when details ? 'pronouns' then details ->> 'pronouns' else c.pronouns end
    where c.id = target_character
    returning c.id into saved;
    if saved is null then
      raise exception 'character_not_found' using errcode = 'P0002';
    end if;
    delete from public.character_hidden_dates h where h.character_id = saved;
  end if;

  if category_ids is not null then
    delete from public.character_categories_links l
    where l.character_id = saved and not (l.character_category_id = any(category_ids));
    insert into public.character_categories_links (character_id, character_category_id)
    select saved, id from unnest(category_ids) as id
    on conflict do nothing;
  end if;

  if (birth_hidden and birth_value is not null) or (death_hidden and death_value is not null) then
    insert into public.character_hidden_dates (character_id, birth, death)
    values (saved, case when birth_hidden then birth_value end, case when death_hidden then death_value end);
  end if;
  return saved;
end;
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
          select coalesce(jsonb_agg((to_jsonb(x) - 'category') || jsonb_build_object('moderation_note', (
            select n.note from public.moderation_notes n where n.character_id = x.id
          ), 'categories', (
            select coalesce(jsonb_agg(l.character_category_id order by l.character_category_id), '[]')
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
