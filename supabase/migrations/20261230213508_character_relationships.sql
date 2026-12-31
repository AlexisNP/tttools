create table public.character_relationships (
  id                    bigint generated always as identity primary key,
  character_id          bigint not null references public.characters on delete cascade,
  target_character_id   bigint references public.characters on delete cascade,
  target_category_id    bigint references public.character_categories on delete cascade,
  name                  text not null,
  hidden                boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint character_relationships_target_check check (
    num_nonnulls(target_character_id, target_category_id) = 1
    and target_character_id is distinct from character_id
  ),
  constraint character_relationships_name_check check (char_length(name) <= 80 and name ~ '[^[:space:]]')
);
create index character_relationships_character_id_idx on public.character_relationships (character_id);
create index character_relationships_target_character_id_idx on public.character_relationships (target_character_id);
create index character_relationships_target_category_id_idx on public.character_relationships (target_category_id);

create trigger handle_updated_at before update on public.character_relationships
  for each row execute procedure extensions.moddatetime (updated_at);
create trigger limit_rows_insert after insert on public.character_relationships referencing new table as added
  for each statement execute function private.limit_rows('character_id', '50');
create trigger limit_rows_update after update on public.character_relationships referencing new table as added
  for each statement execute function private.limit_rows('character_id', '50');
create trigger touch_character after insert or update or delete on public.character_relationships
  for each row execute function private.touch_character();

alter table public.character_relationships enable row level security;
revoke all on public.character_relationships from anon, authenticated;
grant select on public.character_relationships to anon, authenticated;
grant delete on public.character_relationships to authenticated;
grant insert (character_id, target_character_id, target_category_id, name, hidden),
  update (target_character_id, target_category_id, name, hidden)
  on public.character_relationships to authenticated;

create policy "Allow GMs to manage their characters' relationships" on public.character_relationships
  for all to authenticated
  using (
    exists (
      select 1 from public.characters c join public.worlds w on w.id = c.world_id
      where c.id = character_relationships.character_id and w.gm_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.characters c join public.worlds w on w.id = c.world_id
      where c.id = character_relationships.character_id and w.gm_id = (select auth.uid())
        and (target_character_id is null or exists (
          select 1 from public.characters t
          where t.id = character_relationships.target_character_id and t.world_id = c.world_id
        ))
        and (target_category_id is null or exists (
          select 1 from public.character_categories t
          where t.id = character_relationships.target_category_id and t.world_id = c.world_id
        ))
    )
  );
create policy "Allow access to the relationships between visible characters" on public.character_relationships
  for select to anon, authenticated
  using (
    not hidden
    and exists (select 1 from public.characters c where c.id = character_relationships.character_id)
    and (
      exists (select 1 from public.characters t where t.id = character_relationships.target_character_id)
      or exists (select 1 from public.character_categories t where t.id = character_relationships.target_category_id)
    )
  );
create policy "Banned accounts cannot post" on public.character_relationships
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

create or replace function public.moderation_item(item_target public.report_target, item_id bigint)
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
      'name', x.name, 'pronouns', x.pronouns, 'description', x.description, 'wiki', x.wiki, 'sections', (
        select coalesce(
          jsonb_agg(jsonb_build_object('title', s.title, 'content', s.content) order by s.position, s.id), '[]'
        )
        from public.character_sections s where s.character_id = x.id and not s.hidden
      ), 'relationships', (
        select coalesce(jsonb_agg(jsonb_build_object('name', r.name, 'target', coalesce(
          (select t.name from public.characters t where t.id = r.target_character_id),
          (select t.name from public.character_categories t where t.id = r.target_category_id)
        )) order by r.id), '[]')
        from public.character_relationships r where r.character_id = x.id and not r.hidden
      )
    )
  from public.characters x
  left join public.worlds w on w.id = x.world_id
  where item_target = 'character' and x.id = item_id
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
