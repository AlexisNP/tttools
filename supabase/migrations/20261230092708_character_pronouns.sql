alter table public.characters
  add column pronouns text,
  add constraint characters_pronouns_check check (char_length(pronouns) <= 120);
grant insert (pronouns), update (pronouns) on public.characters to authenticated;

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
  birth_value json := nullif(details -> 'birth', 'null')::json;
  death_value json := nullif(details -> 'death', 'null')::json;
  birth_hidden boolean := coalesce((details ->> 'hiddenBirth')::boolean, false);
  death_hidden boolean := coalesce((details ->> 'hiddenDeath')::boolean, false);
begin
  if target_character is null then
    insert into public.characters (name, description, hidden, calendar_id, birth, death, wiki, pronouns, world_id)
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

  if (birth_hidden and birth_value is not null) or (death_hidden and death_value is not null) then
    insert into public.character_hidden_dates (character_id, birth, death)
    values (saved, case when birth_hidden then birth_value end, case when death_hidden then death_value end);
  end if;
  return saved;
end;
$$;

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
      )
    )
  from public.characters x
  left join public.worlds w on w.id = x.world_id
  where item_target = 'character' and x.id = item_id
$$;
