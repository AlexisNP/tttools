/**
 * World banners, for databases created before 2026-12-09: the `banner_path` column of worlds
 * and its check, the public `world-banners` storage bucket, and the policies letting a world's
 * GM list, add and delete its banner files. Same definitions as
 * supabase/migrations/03_worlds.sql. Existing worlds have no banner.
 * Safe to run more than once, in the SQL editor, after 2026-12-05_twelve_moons.sql.
 */
begin;

alter table public.worlds add column if not exists banner_path text;
comment on column public.worlds.banner_path is
  'Path of the banner image in the world-banners storage bucket (<world id>/<uuid>.<ext>), or null.';
-- A banner stays in its world's folder of the world-banners bucket: a world cannot point to
-- another world's image
alter table public.worlds drop constraint if exists worlds_banner_path_check;
alter table public.worlds add constraint worlds_banner_path_check
  check (banner_path is null or (split_part(banner_path, '/', 1) = id::text and char_length(banner_path) <= 128));

-- World banners
-- One image per world, in a public bucket: pages load it through its public URL, which skips
-- RLS, and the random file name keeps a draft world's banner unguessable. Files live in a folder
-- named after their world's id (<world id>/<uuid>.<ext>), so the policies below let only that
-- world's GM list, add and delete them. The worlds RLS also applies in their subquery. In it,
-- the object's name must be written `objects.name`: a bare `name` is the world's name.
-- No update policy: a new banner is a new file, and the API deletes the old one.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('world-banners', 'world-banners', true, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Allow GMs to see their world banners" on storage.objects;
create policy "Allow GMs to see their world banners" on storage.objects
    for select
    to authenticated
    using (
        bucket_id = 'world-banners' and exists (
            select 1
            from public.worlds w
            where w.id::text = (storage.foldername(objects.name))[1]
            and w.gm_id = auth.uid()
        )
    );
drop policy if exists "Allow GMs to add world banners" on storage.objects;
create policy "Allow GMs to add world banners" on storage.objects
    for insert
    to authenticated
    with check (
        bucket_id = 'world-banners' and exists (
            select 1
            from public.worlds w
            where w.id::text = (storage.foldername(objects.name))[1]
            and w.gm_id = auth.uid()
        )
    );
drop policy if exists "Allow GMs to delete their world banners" on storage.objects;
create policy "Allow GMs to delete their world banners" on storage.objects
    for delete
    to authenticated
    using (
        bucket_id = 'world-banners' and exists (
            select 1
            from public.worlds w
            where w.id::text = (storage.foldername(objects.name))[1]
            and w.gm_id = auth.uid()
        )
    );

commit;
