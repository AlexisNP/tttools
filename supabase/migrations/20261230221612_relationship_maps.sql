create table public.relationship_maps (
  id            bigint generated always as identity primary key,
  short_id      text not null unique default public.generate_short_id(),
  world_id      bigint not null references public.worlds on delete cascade,
  name          text not null,
  hidden        boolean not null default true,
  created_at    timestamptz not null default now(),
  constraint relationship_maps_name_check check (char_length(name) <= 80 and name ~ '[^[:space:]]')
);
create index relationship_maps_world_id_idx on public.relationship_maps (world_id);

create table public.relationship_map_items (
  id              bigint generated always as identity primary key,
  map_id          bigint not null references public.relationship_maps on delete cascade,
  character_id    bigint references public.characters on delete cascade,
  category_id     bigint references public.character_categories on delete cascade,
  x               real not null,
  y               real not null,
  unique (map_id, character_id),
  unique (map_id, category_id),
  constraint relationship_map_items_target_check check (num_nonnulls(character_id, category_id) = 1),
  constraint relationship_map_items_place_check check (x between -100000 and 100000 and y between -100000 and 100000)
);
create index relationship_map_items_character_id_idx on public.relationship_map_items (character_id);
create index relationship_map_items_category_id_idx on public.relationship_map_items (category_id);

create trigger limit_rows_insert after insert on public.relationship_maps referencing new table as added
  for each statement execute function private.limit_rows('world_id', '50');
create trigger limit_rows_update after update on public.relationship_maps referencing new table as added
  for each statement execute function private.limit_rows('world_id', '50');
create trigger limit_rows_insert after insert on public.relationship_map_items referencing new table as added
  for each statement execute function private.limit_rows('map_id', '200');
create trigger limit_rows_update after update on public.relationship_map_items referencing new table as added
  for each statement execute function private.limit_rows('map_id', '200');

alter table public.relationship_maps enable row level security;
alter table public.relationship_map_items enable row level security;
revoke all on public.relationship_maps, public.relationship_map_items from anon, authenticated;
grant select on public.relationship_maps, public.relationship_map_items to anon, authenticated;
grant delete on public.relationship_maps, public.relationship_map_items to authenticated;
grant insert (world_id, name, hidden), update (name, hidden) on public.relationship_maps to authenticated;
grant insert (map_id, character_id, category_id, x, y) on public.relationship_map_items to authenticated;

create policy "Allow GMs to manage their worlds' maps" on public.relationship_maps
  for all to authenticated
  using (
    exists (
      select 1 from public.worlds w
      where w.id = relationship_maps.world_id and w.gm_id = (select auth.uid())
    )
  );
create policy "Allow public access to the public maps of published worlds" on public.relationship_maps
  for select to anon, authenticated
  using (
    not hidden and exists (
      select 1 from public.worlds w where w.id = relationship_maps.world_id and w.state = 'published'
    )
  );
create policy "Banned accounts cannot post" on public.relationship_maps
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

create policy "Allow GMs to manage what is on their maps" on public.relationship_map_items
  for all to authenticated
  using (
    exists (
      select 1 from public.relationship_maps m join public.worlds w on w.id = m.world_id
      where m.id = relationship_map_items.map_id and w.gm_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.relationship_maps m join public.worlds w on w.id = m.world_id
      where m.id = relationship_map_items.map_id and w.gm_id = (select auth.uid())
        and (
          exists (
            select 1 from public.characters c
            where c.id = relationship_map_items.character_id and c.world_id = m.world_id
          )
          or exists (
            select 1 from public.character_categories c
            where c.id = relationship_map_items.category_id and c.world_id = m.world_id
          )
        )
    )
  );
create policy "Allow access to what is visible on visible maps" on public.relationship_map_items
  for select to anon, authenticated
  using (
    exists (select 1 from public.relationship_maps m where m.id = relationship_map_items.map_id)
    and (
      exists (select 1 from public.characters c where c.id = relationship_map_items.character_id)
      or exists (select 1 from public.character_categories c where c.id = relationship_map_items.category_id)
    )
  );
create policy "Banned accounts cannot post" on public.relationship_map_items
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

create function public.save_relationship_map_items(target_map bigint, items jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  in_world bigint;
begin
  select m.world_id into in_world
  from public.relationship_maps m join public.worlds w on w.id = m.world_id
  where m.id = target_map and w.gm_id = (select auth.uid())
  for update of m;
  if in_world is null then
    raise exception 'map_not_found' using errcode = 'P0002';
  end if;

  delete from public.relationship_map_items i where i.map_id = target_map;
  insert into public.relationship_map_items (map_id, character_id, category_id, x, y)
  select target_map, c.id, cat.id, (n ->> 'x')::real, (n ->> 'y')::real
  from jsonb_array_elements(items) with ordinality as sent(n, place)
  left join public.characters c on c.id = (n ->> 'characterId')::bigint and c.world_id = in_world
  left join public.character_categories cat on cat.id = (n ->> 'categoryId')::bigint and cat.world_id = in_world
  where num_nonnulls(c.id, cat.id) = 1
  order by sent.place;
end
$$;
revoke execute on function public.save_relationship_map_items from public, anon;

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
