create or replace function private.touch_character()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  touched bigint := case when tg_op = 'DELETE' then old.character_id else new.character_id end;
begin
  if exists (
    select 1 from public.characters c
    where c.id = touched and coalesce(c.updated_at, c.created_at) is distinct from now()
  ) then
    update public.characters c set updated_at = now() where c.id = touched;
  end if;
  return null;
end;
$$;

create function public.import_characters(target_world bigint, new_categories jsonb, new_characters jsonb)
returns bigint[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  category_ids bigint[];
  created bigint[] := '{}';
begin
  perform 1 from public.worlds w
  where w.id = target_world and w.gm_id = (select auth.uid()) for update;
  if not found then
    raise exception 'world_not_found' using errcode = 'P0002';
  end if;

  insert into public.character_categories (name, color, hidden, world_id)
  select btrim(n.value ->> 'name'), coalesce(n.value ->> 'color', 'black')::public.app_colors,
    coalesce((n.value ->> 'hidden')::boolean, false), target_world
  from jsonb_array_elements(new_categories) with ordinality as n
  where not exists (
    select 1 from public.character_categories cat
    where cat.world_id = target_world and lower(btrim(cat.name)) = lower(btrim(n.value ->> 'name'))
  )
  order by n.ordinality;

  select coalesce(array_agg((
    select min(cat.id) from public.character_categories cat
    where cat.world_id = target_world and lower(btrim(cat.name)) = lower(btrim(n.value ->> 'name'))
  ) order by n.ordinality), '{}') into category_ids
  from jsonb_array_elements(new_categories) with ordinality as n;

  with added as (
    insert into public.characters
      (name, description, hidden, calendar_id, birth, death, wiki, pronouns, world_id)
    select n.value ->> 'name', n.value ->> 'description', (n.value ->> 'hidden')::boolean,
      (n.value ->> 'calendarId')::bigint,
      case when not (n.value ->> 'hiddenBirth')::boolean then nullif(n.value -> 'birth', 'null')::json end,
      case when not (n.value ->> 'hiddenDeath')::boolean then nullif(n.value -> 'death', 'null')::json end,
      n.value ->> 'wiki', n.value ->> 'pronouns', target_world
    from jsonb_array_elements(new_characters) with ordinality as n
    order by n.ordinality
    returning id
  )
  select coalesce(array_agg(id order by id), '{}') into created from added;

  insert into public.character_hidden_dates (character_id, birth, death)
  select created[n.ordinality], d.birth, d.death
  from jsonb_array_elements(new_characters) with ordinality as n
  cross join lateral (select
    case when (n.value ->> 'hiddenBirth')::boolean then nullif(n.value -> 'birth', 'null')::json end as birth,
    case when (n.value ->> 'hiddenDeath')::boolean then nullif(n.value -> 'death', 'null')::json end as death
  ) as d
  where num_nonnulls(d.birth, d.death) > 0;

  insert into public.character_categories_links (character_id, character_category_id, secret)
  select created[n.ordinality], category_ids[(c ->> 'category')::int + 1], (c ->> 'secret')::boolean
  from jsonb_array_elements(new_characters) with ordinality as n
  cross join lateral jsonb_array_elements(n.value -> 'categories') as c;

  insert into public.character_sections (character_id, title, content, hidden, position)
  select created[n.ordinality], s.value ->> 'title', s.value ->> 'content',
    (s.value ->> 'hidden')::boolean, s.ordinality - 1
  from jsonb_array_elements(new_characters) with ordinality as n
  cross join lateral jsonb_array_elements(n.value -> 'sections') with ordinality as s
  order by n.ordinality, s.ordinality;

  insert into public.character_relationships (character_id, target_character_id, target_category_id, name, hidden)
  select created[n.ordinality],
    coalesce(created[(r.value ->> 'character')::int + 1], (r.value ->> 'characterId')::bigint),
    category_ids[(r.value ->> 'category')::int + 1],
    r.value ->> 'name', (r.value ->> 'hidden')::boolean
  from jsonb_array_elements(new_characters) with ordinality as n
  cross join lateral jsonb_array_elements(n.value -> 'relationships') with ordinality as r
  order by n.ordinality, r.ordinality;

  return created;
end
$$;
revoke execute on function public.import_characters from public, anon;
