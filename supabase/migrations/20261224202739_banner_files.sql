create function private.is_banner_name(file text)
returns boolean language sql immutable set search_path = '' as $$
  select file ~ '^[0-9]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$'
$$;
create function private.banner_count(world text)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects o
  where o.bucket_id = 'world-banners' and (storage.foldername(o.name))[1] = world
$$;

alter policy "Allow GMs to add world banners" on storage.objects
  with check (
    bucket_id = 'world-banners'
    and private.is_banner_name(objects.name)
    and private.banner_count((storage.foldername(objects.name))[1]) < 3
    and exists (
      select 1 from public.worlds w
      where w.id::text = (storage.foldername(objects.name))[1] and w.gm_id = (select auth.uid())
    )
  );

create or replace function public.purge_orphaned_banners()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  secret text;
  file text;
  sent int := 0;
begin
  select s.decrypted_secret into base from vault.decrypted_secrets s where s.name = 'project_url';
  select s.decrypted_secret into secret from vault.decrypted_secrets s where s.name = 'secret_key';
  for file in
    select o.name from storage.objects o
    left join public.worlds w on w.id::text = (storage.foldername(o.name))[1]
    where o.bucket_id = 'world-banners'
      and private.is_banner_name(o.name)
      and (
        w.id is null
        or (o.created_at < now() - interval '1 day' and w.banner_path is distinct from o.name)
      )
    order by o.created_at
    limit 200
  loop
    if base is null or secret is null then
      raise exception 'Vault secrets project_url and secret_key are needed to delete banner files';
    end if;
    perform net.http_delete(
      url := base || '/storage/v1/object/world-banners/' || file,
      headers := jsonb_build_object('apikey', secret)
    );
    sent := sent + 1;
  end loop;
  return sent;
end;
$$;
