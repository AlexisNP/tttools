create or replace function private.has_only_unseen_characters(target_category bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.character_categories_links l where l.character_category_id = target_category
  ) and not exists (
    select 1 from public.character_categories_links l
    join public.characters c on c.id = l.character_id
    where l.character_category_id = target_category and not l.secret
      and (
        (not c.hidden and not private.has_private_category(c.id))
        or (select public.can_moderate())
      )
  )
$$;
