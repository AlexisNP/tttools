alter table public.character_relationships
  add column target_event_id bigint references public.calendar_events on delete cascade,
  drop constraint character_relationships_target_check,
  add constraint character_relationships_target_check check (
    num_nonnulls(target_character_id, target_category_id, target_event_id) = 1
    and target_character_id is distinct from character_id
  );
create index character_relationships_target_event_id_idx on public.character_relationships (target_event_id);
grant insert (target_event_id), update (target_event_id) on public.character_relationships to authenticated;

alter policy "Allow GMs to manage their characters' relationships" on public.character_relationships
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
        and (target_event_id is null or exists (
          select 1 from public.calendar_events e join public.calendars cal on cal.id = e.calendar_id
          where e.id = character_relationships.target_event_id and cal.world_id = c.world_id
        ))
    )
  );
alter policy "Allow access to the relationships between visible characters" on public.character_relationships
  using (
    not hidden
    and exists (select 1 from public.characters c where c.id = character_relationships.character_id)
    and (
      exists (select 1 from public.characters t where t.id = character_relationships.target_character_id)
      or exists (select 1 from public.character_categories t where t.id = character_relationships.target_category_id)
      or exists (
        select 1 from public.calendar_events e
        where e.id = character_relationships.target_event_id and e.orphaned is not true
      )
    )
  );

alter table public.relationship_map_items
  add column event_id bigint references public.calendar_events on delete cascade,
  add unique (map_id, event_id),
  drop constraint relationship_map_items_target_check,
  add constraint relationship_map_items_target_check check (num_nonnulls(character_id, category_id, event_id) = 1);
create index relationship_map_items_event_id_idx on public.relationship_map_items (event_id);
grant insert (event_id) on public.relationship_map_items to authenticated;

alter policy "Allow GMs to manage what is on their maps" on public.relationship_map_items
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
          or exists (
            select 1 from public.calendar_events e join public.calendars cal on cal.id = e.calendar_id
            where e.id = relationship_map_items.event_id and cal.world_id = m.world_id
          )
        )
    )
  );
alter policy "Allow access to what is visible on visible maps" on public.relationship_map_items
  using (
    exists (select 1 from public.relationship_maps m where m.id = relationship_map_items.map_id)
    and (
      exists (select 1 from public.characters c where c.id = relationship_map_items.character_id)
      or exists (select 1 from public.character_categories c where c.id = relationship_map_items.category_id)
      or exists (
        select 1 from public.calendar_events e
        where e.id = relationship_map_items.event_id and e.orphaned is not true
      )
    )
  );

create or replace function public.save_relationship_map_items(target_map bigint, items jsonb)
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
  insert into public.relationship_map_items (map_id, character_id, category_id, event_id, x, y)
  select target_map, c.id, cat.id, e.id, (n ->> 'x')::real, (n ->> 'y')::real
  from jsonb_array_elements(items) with ordinality as sent(n, place)
  left join public.characters c on c.id = (n ->> 'characterId')::bigint and c.world_id = in_world
  left join public.character_categories cat on cat.id = (n ->> 'categoryId')::bigint and cat.world_id = in_world
  left join public.calendar_events e on e.id = (n ->> 'eventId')::bigint and exists (
    select 1 from public.calendars cal where cal.id = e.calendar_id and cal.world_id = in_world
  )
  where num_nonnulls(c.id, cat.id, e.id) = 1
  order by sent.place;
end
$$;

create function public.search_world_events(target_world bigint, words text, page_start int, page_size int)
returns setof public.calendar_events
language sql stable security invoker set search_path = '' as $$
  select e.*
  from public.calendar_events e
  where e.calendar_id in (
      select c.id from public.calendars c join public.worlds w on w.id = c.world_id
      where c.world_id = target_world and w.gm_id = (select auth.uid())
    )
    and e.orphaned is not true
    and strpos(
      regexp_replace(replace(replace(normalize(lower(e.title), nfd), 'œ', 'oe'), 'æ', 'ae'), '[^[:alnum:]]+', '', 'g'),
      (select regexp_replace(replace(replace(normalize(lower(words), nfd), 'œ', 'oe'), 'æ', 'ae'), '[^[:alnum:]]+', '', 'g'))
    ) > 0
  order by e.calendar_id, (e.start_date ->> 'year')::int, (e.start_date ->> 'month')::int,
    (e.start_date ->> 'day')::int, e.id
  offset greatest(page_start, 0) limit least(greatest(page_size, 1), 100)
$$;
revoke execute on function public.search_world_events from public, anon;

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
          (select t.name from public.character_categories t where t.id = r.target_category_id),
          (select e.title from public.calendar_events e where e.id = r.target_event_id)
        )) order by r.id), '[]')
        from public.character_relationships r where r.character_id = x.id and not r.hidden
      )
    )
  from public.characters x
  left join public.worlds w on w.id = x.world_id
  where item_target = 'character' and x.id = item_id
$$;
