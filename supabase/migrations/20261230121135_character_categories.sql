alter table public.character_categories
  add column hidden boolean not null default false,
  add constraint character_categories_name_check check (char_length(btrim(name)) between 1 and 64);
create index character_categories_world_id_idx on public.character_categories (world_id);
create index characters_category_idx on public.characters (category);

create trigger handle_updated_at before update on public.character_categories
  for each row execute procedure extensions.moddatetime (updated_at);
create trigger limit_rows_insert after insert on public.character_categories referencing new table as added
  for each statement execute function private.limit_rows('world_id', '50');
create trigger limit_rows_update after update on public.character_categories referencing new table as added
  for each statement execute function private.limit_rows('world_id', '50');

grant insert (name, color, hidden, world_id), update (name, color, hidden)
  on public.character_categories to authenticated;

create policy "Allow GMs to manage their character categories" on public.character_categories
  for all to authenticated
  using (
    exists (
      select 1 from public.worlds w
      where w.id = character_categories.world_id and w.gm_id = (select auth.uid())
    )
  );
create policy "Allow public access to character categories of published worlds" on public.character_categories
  for select to anon, authenticated
  using (
    not hidden and exists (
      select 1 from public.worlds w
      where w.id = character_categories.world_id and w.state = 'published'
    )
  );
create policy "Banned accounts cannot post" on public.character_categories
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

alter policy "Allow public access to characters of published worlds" on public.characters
  using (
    not hidden and moderation_hidden_at is null and exists (
      select 1 from public.worlds w where w.id = characters.world_id and w.state = 'published'
    )
    and (category is null or exists (
      select 1 from public.character_categories cat
      where cat.id = characters.category and not cat.hidden
    ))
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
    and (category is null or exists (
      select 1 from public.character_categories cat
      where cat.id = characters.category and cat.world_id = characters.world_id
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
    and (category is null or exists (
      select 1 from public.character_categories cat
      where cat.id = characters.category and cat.world_id = characters.world_id
    ))
  );

create function public.update_character_categories(target_world bigint, new_categories jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  old_ids bigint[];
  kept_ids bigint[];
begin
  perform 1 from public.worlds w
  where w.id = target_world and w.gm_id = (select auth.uid()) for update;
  if not found then
    raise exception 'world_not_found' using errcode = 'P0002';
  end if;

  if jsonb_typeof(new_categories) is distinct from 'array'
    or jsonb_array_length(new_categories) > 50 then
    raise exception 'too_many_categories' using errcode = '22023';
  end if;

  if (select count(*) <> count(distinct lower(btrim(n ->> 'name')))
      from jsonb_array_elements(new_categories) as n) then
    raise exception 'same_category_name' using errcode = '23505';
  end if;

  select coalesce(array_agg(cat.id), '{}') into old_ids
  from public.character_categories cat where cat.world_id = target_world;

  select coalesce(array_agg((n ->> 'id')::bigint), '{}') into kept_ids
  from jsonb_array_elements(new_categories) as n where n ->> 'id' is not null;

  if not (kept_ids <@ old_ids)
    or cardinality(kept_ids) <> (select count(distinct id) from unnest(kept_ids) as id) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  delete from public.character_categories cat
  where cat.world_id = target_world and not (cat.id = any(kept_ids));

  update public.character_categories cat set
    name = btrim(n ->> 'name'),
    color = coalesce(n ->> 'color', 'black')::public.app_colors,
    hidden = coalesce((n ->> 'hidden')::boolean, false)
  from jsonb_array_elements(new_categories) as n
  where cat.id = (n ->> 'id')::bigint and cat.world_id = target_world;

  insert into public.character_categories (name, color, hidden, world_id)
  select
    btrim(n ->> 'name'),
    coalesce(n ->> 'color', 'black')::public.app_colors,
    coalesce((n ->> 'hidden')::boolean, false),
    target_world
  from jsonb_array_elements(new_categories) as n
  where n ->> 'id' is null;
end
$$;

create function public.update_characters(target_world bigint, character_ids bigint[], changes jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  updated bigint;
begin
  if changes ->> 'categoryId' is not null and not exists (
    select 1 from public.character_categories cat
    where cat.id = (changes ->> 'categoryId')::bigint and cat.world_id = target_world
  ) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  update public.characters c set
    category = case when changes ? 'categoryId' then (changes ->> 'categoryId')::bigint else c.category end,
    hidden = case when changes ? 'hidden' then (changes ->> 'hidden')::boolean else c.hidden end
  where c.world_id = target_world and c.id = any(character_ids);

  get diagnostics updated = row_count;
  if updated <> (select count(distinct id) from unnest(character_ids) as id) then
    raise exception 'unknown_character' using errcode = '22023';
  end if;
end
$$;

revoke execute on function public.update_character_categories, public.update_characters from public, anon;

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
begin
  if target_character is not null then
    select c.world_id into in_world from public.characters c where c.id = target_character;
    if in_world is null then
      raise exception 'character_not_found' using errcode = 'P0002';
    end if;
  end if;
  if details ->> 'categoryId' is not null and not exists (
    select 1 from public.character_categories cat
    where cat.id = (details ->> 'categoryId')::bigint and cat.world_id = in_world
  ) then
    raise exception 'unknown_category' using errcode = '22023';
  end if;

  if target_character is null then
    insert into public.characters
      (name, description, hidden, calendar_id, birth, death, wiki, pronouns, category, world_id)
    values (
      details ->> 'name', details ->> 'description', (details ->> 'hidden')::boolean,
      (details ->> 'calendarId')::bigint,
      case when not birth_hidden then birth_value end, case when not death_hidden then death_value end,
      details ->> 'wiki', details ->> 'pronouns', (details ->> 'categoryId')::bigint, target_world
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
      pronouns = case when details ? 'pronouns' then details ->> 'pronouns' else c.pronouns end,
      category = case when details ? 'categoryId' then (details ->> 'categoryId')::bigint else c.category end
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
