update public.character_categories_links l set secret = false
from public.character_categories cat
where cat.id = l.character_category_id and cat.hidden and l.secret;

create or replace function private.has_private_category(target_character bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.character_categories_links l
    join public.character_categories cat on cat.id = l.character_category_id
    where l.character_id = target_character and cat.hidden and not l.secret
  )
$$;

alter policy "Allow access to the categories of visible characters" on public.character_categories_links
  using (
    exists (select 1 from public.characters c where c.id = character_categories_links.character_id)
    and (
      not secret
      or exists (
        select 1 from public.characters c
        join public.worlds w on w.id = c.world_id
        where c.id = character_categories_links.character_id and w.gm_id = (select auth.uid())
      )
    )
  );
drop function private.is_private_category(bigint);
