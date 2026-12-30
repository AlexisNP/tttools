create function public.has_private_category(public.characters)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select case when public.can_moderate() then private.has_private_category($1.id) end
$$;
revoke execute on function public.has_private_category from public, anon;
