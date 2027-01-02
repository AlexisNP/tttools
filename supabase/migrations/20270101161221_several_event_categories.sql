alter table public.calendar_event_categories_links add column secret boolean not null default false;
create index calendar_event_categories_links_category_id_idx
  on public.calendar_event_categories_links (calendar_event_category_id);
create index calendar_events_category_idx on public.calendar_events (category) where category is not null;
create trigger limit_rows_insert after insert on public.calendar_event_categories_links referencing new table as added
  for each statement execute function private.limit_rows('calendar_event_id', '10');
create trigger limit_rows_update after update on public.calendar_event_categories_links referencing new table as added
  for each statement execute function private.limit_rows('calendar_event_id', '10');

revoke all on public.calendar_event_categories_links from anon, authenticated;
grant select on public.calendar_event_categories_links to anon, authenticated;
grant insert (calendar_event_id, calendar_event_category_id, secret), delete
  on public.calendar_event_categories_links to authenticated;

create function private.event_has_private_category(target_event bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.calendar_event_categories_links l
    join public.calendar_event_categories cat on cat.id = l.calendar_event_category_id
    where l.calendar_event_id = target_event and cat.hidden and not l.secret
  )
$$;
create function private.has_only_secret_events(target_category bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.calendar_event_categories_links l where l.calendar_event_category_id = target_category
  ) and not exists (
    select 1 from public.calendar_event_categories_links l
    where l.calendar_event_category_id = target_category and not l.secret
  ) and not exists (
    select 1 from public.calendar_events e where e.category = target_category
  )
$$;

create function private.calendar_of_event(target_event bigint)
returns bigint language sql stable security definer set search_path = '' as $$
  select e.calendar_id from public.calendar_events e where e.id = target_event
$$;
create function private.calendar_of_public_event(target_event bigint)
returns bigint language sql stable security definer set search_path = '' as $$
  select e.calendar_id from public.calendar_events e
  where e.id = target_event and not e.hidden and e.moderation_hidden_at is null
    and not exists (select 1 from public.calendar_event_categories cat where cat.id = e.category and cat.hidden)
    and not private.event_has_private_category(e.id)
$$;
create function private.calendar_of_event_category(target_category bigint)
returns bigint language sql stable security definer set search_path = '' as $$
  select cat.calendar_id from public.calendar_event_categories cat where cat.id = target_category
$$;

create policy "Allow access to the categories of visible events" on public.calendar_event_categories_links
  for select to anon, authenticated
  using (
    private.calendar_of_event(calendar_event_id) in (
      select c.id from public.calendars c join public.worlds w on w.id = c.world_id where w.gm_id = (select auth.uid())
    )
    or (
      not secret and private.calendar_of_public_event(calendar_event_id) in (
        select c.id from public.calendars c where c.state = 'published'
      )
    )
  );
create policy "Allow GMs to add categories to their events" on public.calendar_event_categories_links
  for insert to authenticated
  with check (
    private.calendar_of_event(calendar_event_id) in (
      select c.id from public.calendars c join public.worlds w on w.id = c.world_id where w.gm_id = (select auth.uid())
    )
    and private.calendar_of_event_category(calendar_event_category_id) = private.calendar_of_event(calendar_event_id)
  );
create policy "Allow GMs to remove categories from their events" on public.calendar_event_categories_links
  for delete to authenticated
  using (
    private.calendar_of_event(calendar_event_id) in (
      select c.id from public.calendars c join public.worlds w on w.id = c.world_id where w.gm_id = (select auth.uid())
    )
  );
create policy "Banned accounts cannot post" on public.calendar_event_categories_links
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

alter policy "Allow anon access to non-hidden events in published calendars" on public.calendar_events
  using (
    not hidden and moderation_hidden_at is null and exists (
      select 1 from public.calendars
      where calendars.id = calendar_events.calendar_id and calendars.state = 'published'
    )
    and (category is null or exists (
      select 1 from public.calendar_event_categories cat where cat.id = calendar_events.category and not cat.hidden
    ))
    and not private.event_has_private_category(id)
  );
alter policy "Allow moderators to read public, reported or moderated events" on public.calendar_events
  using (
    (select public.can_moderate())
    and (
      (
        not hidden
        and exists (
          select 1 from public.calendars
          where calendars.id = calendar_events.calendar_id and calendars.state = 'published'
        )
        and (category is null or exists (
          select 1 from public.calendar_event_categories cat where cat.id = calendar_events.category and not cat.hidden
        ))
        and not private.event_has_private_category(id)
      )
      or exists (
        select 1 from public.content_reports r where r.target = 'event' and r.target_id = calendar_events.id
      )
      or moderation_hidden_at is not null
      or review_requested_at is not null
    )
  );
alter policy "Allow anonymous access to published event categories" on public.calendar_event_categories
  using (
    not hidden and exists (
      select 1 from public.calendars c
      where c.id = calendar_event_categories.calendar_id and c.state = 'published'
    )
    and not private.has_only_secret_events(id)
  );

create function private.settle_event_categories(event_ids bigint[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.calendar_events e set category = first_shown.id
  from (
    select distinct on (l.calendar_event_id) l.calendar_event_id as event_id, cat.id
    from public.calendar_event_categories_links l
    join public.calendar_event_categories cat on cat.id = l.calendar_event_category_id
    where l.calendar_event_id = any(event_ids) and not l.secret
    order by l.calendar_event_id, lower(cat.name), cat.id
  ) as first_shown
  where e.id = first_shown.event_id and e.category is null;

  delete from public.calendar_event_categories_links l
  using public.calendar_events e
  where e.id = l.calendar_event_id and e.id = any(event_ids) and l.calendar_event_category_id = e.category;
$$;

create function private.check_event_category_count(event_ids bigint[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.calendar_event_categories_links l
    join public.calendar_events e on e.id = l.calendar_event_id
    where e.id = any(event_ids)
    group by e.id, e.category
    having count(*) + (e.category is not null)::int > 10
  ) then
    raise exception 'too_many_event_categories' using errcode = '22023';
  end if;
end
$$;

create function public.save_calendar_event(
  target_calendar bigint,
  details jsonb,
  target_event bigint default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved bigint;
  category_ids bigint[];
  secret_ids bigint[] := '{}';
  main_id bigint;
  sets_main boolean := details ? 'categoryIds' or details ? 'category';
begin
  if details ? 'categoryIds' then
    select coalesce(array_agg(id::bigint order by place), '{}') into category_ids
    from jsonb_array_elements_text(details -> 'categoryIds') with ordinality as sent(id, place);
    select coalesce(array_agg(id::bigint), '{}') into secret_ids
    from jsonb_array_elements_text(coalesce(details -> 'secretCategoryIds', '[]')) as id;
    select id into main_id from unnest(category_ids) with ordinality as sent(id, place)
    where not (id = any(secret_ids)) order by place limit 1;
  elsif details ->> 'category' is not null then
    main_id := (details ->> 'category')::bigint;
    category_ids := null;
  end if;

  if exists (
    select 1 from unnest(coalesce(category_ids, '{}') || main_id) as wanted
    where wanted is not null and not exists (
      select 1 from public.calendar_event_categories cat
      where cat.id = wanted and cat.calendar_id = target_calendar
    )
  ) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  if target_event is null then
    insert into public.calendar_events
      (title, description, location, start_date, end_date, hidden, repeat, category, calendar_id)
    values (
      details ->> 'title', details ->> 'description', details ->> 'location',
      (details -> 'startDate')::json, nullif(details -> 'endDate', 'null')::json,
      coalesce((details ->> 'hidden')::boolean, false), nullif(details -> 'repeat', 'null'),
      main_id, target_calendar
    )
    returning id into saved;
  else
    update public.calendar_events e set
      title = details ->> 'title',
      description = case when details ? 'description' then details ->> 'description' else e.description end,
      location = case when details ? 'location' then details ->> 'location' else e.location end,
      start_date = (details -> 'startDate')::json,
      end_date = case when details ? 'endDate' then nullif(details -> 'endDate', 'null')::json else e.end_date end,
      hidden = case when details ? 'hidden' then (details ->> 'hidden')::boolean else e.hidden end,
      repeat = case when details ? 'repeat' then nullif(details -> 'repeat', 'null') else e.repeat end,
      category = case when sets_main then main_id else e.category end,
      orphaned = false,
      removed_months = null
    where e.id = target_event and e.calendar_id = target_calendar
    returning e.id into saved;
    if saved is null then
      raise exception 'unknown_event' using errcode = '22023';
    end if;
  end if;

  if category_ids is not null then
    delete from public.calendar_event_categories_links l where l.calendar_event_id = saved;
    insert into public.calendar_event_categories_links (calendar_event_id, calendar_event_category_id, secret)
    select distinct saved, id, id = any(secret_ids) from unnest(category_ids) as id
    where id is distinct from main_id;
  elsif sets_main and main_id is not null then
    delete from public.calendar_event_categories_links l
    where l.calendar_event_id = saved and l.calendar_event_category_id = main_id;
  end if;
  perform private.check_event_category_count(array[saved]);
  return saved;
end
$$;
revoke execute on function public.save_calendar_event from public, anon;

create or replace function public.update_calendar_events(
  target_calendar bigint,
  event_ids bigint[],
  changes jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  updated bigint;
  wanted bigint;
  moves boolean := changes ? 'dates';
  ids bigint[];
  starts json[];
  ends json[];
  repeats jsonb[];
  added bigint[];
  removed bigint[];
begin
  select count(distinct id) into wanted from unnest(event_ids) as id;
  select coalesce(array_agg(distinct id::bigint), '{}') into added
  from jsonb_array_elements_text(coalesce(changes -> 'addCategoryIds', '[]')) as id;
  select coalesce(array_agg(distinct id::bigint), '{}') into removed
  from jsonb_array_elements_text(coalesce(changes -> 'removeCategoryIds', '[]')) as id;

  if exists (
    select 1 from unnest(added || removed || (changes ->> 'category')::bigint) as sent
    where sent is not null and not exists (
      select 1 from public.calendar_event_categories cat
      where cat.id = sent and cat.calendar_id = target_calendar
    )
  ) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  if moves and (
    select count(distinct (d ->> 'id')::bigint) filter (where (d ->> 'id')::bigint = any(event_ids)) <> wanted
      or count(*) <> wanted
      or bool_or(jsonb_typeof(d -> 'startDate') is distinct from 'object')
    from jsonb_array_elements(changes -> 'dates') as d
  ) then
    raise exception 'missing_dates' using errcode = '22023';
  end if;

  select array_agg(w.id), array_agg((d.value -> 'startDate')::json),
    array_agg(nullif(d.value -> 'endDate', 'null')::json), array_agg(nullif(d.value -> 'repeat', 'null'))
  into ids, starts, ends, repeats
  from (select distinct unnest(event_ids) as id) as w
  left join jsonb_array_elements(coalesce(changes -> 'dates', '[]')) as d(value) on (d.value ->> 'id')::bigint = w.id;

  update public.calendar_events e set
    category = case
      when changes ? 'category' then (changes ->> 'category')::bigint
      when e.category = any(removed) then null
      else e.category
    end,
    hidden = case when changes ? 'hidden' then (changes ->> 'hidden')::boolean else e.hidden end,
    location = case when changes ? 'location' then changes ->> 'location' else e.location end,
    start_date = case when moves then sent.start_date else e.start_date end,
    end_date = case when moves then sent.end_date else e.end_date end,
    repeat = case when moves then sent.repeat else e.repeat end,
    orphaned = e.orphaned and not moves,
    removed_months = case when not moves then e.removed_months end
  from unnest(ids, starts, ends, repeats) as sent(id, start_date, end_date, repeat)
  where e.calendar_id = target_calendar and e.id = sent.id;

  get diagnostics updated = row_count;
  if updated <> wanted then
    raise exception 'unknown_event' using errcode = '22023';
  end if;

  if cardinality(removed) > 0 then
    delete from public.calendar_event_categories_links l
    where l.calendar_event_id = any(event_ids) and l.calendar_event_category_id = any(removed);
    perform private.settle_event_categories(event_ids);
  end if;
  if cardinality(added) > 0 then
    insert into public.calendar_event_categories_links (calendar_event_id, calendar_event_category_id)
    select distinct e.id, category_id
    from public.calendar_events e cross join unnest(added) as category_id
    where e.id = any(event_ids) and e.category is distinct from category_id
    on conflict do nothing;
    perform private.settle_event_categories(event_ids);
    perform private.check_event_category_count(event_ids);
  end if;
  if changes ->> 'category' is not null then
    perform private.settle_event_categories(event_ids);
  end if;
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
        'relationshipMaps', (
          select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object('items', (
            select coalesce(jsonb_agg(to_jsonb(i) - 'map_id' order by i.id), '[]')
            from public.relationship_map_items i where i.map_id = m.id
          )) order by m.id), '[]')
          from public.relationship_maps m where m.world_id = w.id
        ),
        'characters', (
          select coalesce(jsonb_agg((to_jsonb(x) - 'category') || jsonb_build_object('moderation_note', (
            select n.note from public.moderation_notes n where n.character_id = x.id
          ), 'categories', (
            select coalesce(jsonb_agg(l.character_category_id order by l.character_category_id), '[]')
            from public.character_categories_links l where l.character_id = x.id
          ), 'secretCategories', (
            select coalesce(jsonb_agg(l.character_category_id order by l.character_category_id), '[]')
            from public.character_categories_links l where l.character_id = x.id and l.secret
          ), 'hiddenDates', (
            select to_jsonb(h) - 'character_id' from public.character_hidden_dates h where h.character_id = x.id
          ), 'sections', (
            select coalesce(jsonb_agg(to_jsonb(s) - 'character_id' order by s.position, s.id), '[]')
            from public.character_sections s where s.character_id = x.id
          ), 'relationships', (
            select coalesce(jsonb_agg(to_jsonb(r) - 'character_id' order by r.id), '[]')
            from public.character_relationships r where r.character_id = x.id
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
                select coalesce(jsonb_agg(l.calendar_event_category_id order by l.calendar_event_category_id), '[]')
                from public.calendar_event_categories_links l where l.calendar_event_id = x.id
              ), 'secretCategories', (
                select coalesce(jsonb_agg(l.calendar_event_category_id order by l.calendar_event_category_id), '[]')
                from public.calendar_event_categories_links l where l.calendar_event_id = x.id and l.secret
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
