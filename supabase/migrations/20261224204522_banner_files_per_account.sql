create function private.account_banner_count(account uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects o
  where o.bucket_id = 'world-banners' and o.owner_id = account::text
$$;

alter policy "Allow GMs to add world banners" on storage.objects
  with check (
    bucket_id = 'world-banners'
    and private.is_banner_name(objects.name)
    and private.banner_count((storage.foldername(objects.name))[1]) < 3
    and private.account_banner_count((select auth.uid())) < 150
    and exists (
      select 1 from public.worlds w
      where w.id::text = (storage.foldername(objects.name))[1] and w.gm_id = (select auth.uid())
    )
  );
