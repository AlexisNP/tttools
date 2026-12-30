update public.character_categories
  set name = coalesce(nullif(regexp_replace(name, '^[[:space:]]+|[[:space:]]+$', '', 'g'), ''), '?')
  where char_length(name) > 64 or name !~ '[^[:space:]]';
update public.calendar_event_categories
  set name = coalesce(nullif(regexp_replace(name, '^[[:space:]]+|[[:space:]]+$', '', 'g'), ''), '?')
  where char_length(name) > 64 or name !~ '[^[:space:]]';
update public.calendar_moons
  set name = coalesce(nullif(regexp_replace(name, '^[[:space:]]+|[[:space:]]+$', '', 'g'), ''), '?')
  where char_length(name) > 64 or name !~ '[^[:space:]]';

alter table public.character_categories
  drop constraint character_categories_name_check,
  add constraint character_categories_name_check check (char_length(name) <= 64 and name ~ '[^[:space:]]');
alter table public.calendar_event_categories
  drop constraint calendar_event_categories_name_check,
  add constraint calendar_event_categories_name_check check (char_length(name) <= 64 and name ~ '[^[:space:]]');
alter table public.calendar_moons
  drop constraint calendar_moons_name_check,
  add constraint calendar_moons_name_check check (char_length(name) <= 64 and name ~ '[^[:space:]]');

create function private.has_only_unseen_characters(target_category bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.character_categories_links l where l.character_category_id = target_category
  ) and not exists (
    select 1 from public.character_categories_links l
    join public.characters c on c.id = l.character_id
    where l.character_category_id = target_category and not l.secret
      and not c.hidden and not private.has_private_category(c.id)
  )
$$;
alter policy "Allow public access to character categories of published worlds" on public.character_categories
  using (
    not hidden and exists (
      select 1 from public.worlds w
      where w.id = character_categories.world_id and w.state = 'published'
    )
    and not private.has_only_unseen_characters(id)
  );
drop function private.has_only_secret_characters(bigint);
