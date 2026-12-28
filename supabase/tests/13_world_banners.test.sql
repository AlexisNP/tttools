-- World banners: the column and its check, the world-banners bucket, and who may list, add and
-- delete banner files (the world's GM only).
-- Runs in a transaction rolled back at the end (see 00_schema.test.sql).
begin;
select no_plan();

-- Act as an API caller, like PostgREST does: a database role + JWT claims
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  execute 'set local role anon';
end $$;
create function pg_temp.as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Fixtures: a GM's world, and another user's world
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000b001', 'gm@test.local'),
  ('00000000-0000-0000-0000-00000000b002', 'other@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9501, 'GM world', '00000000-0000-0000-0000-00000000b001', 'published'),
  (9502, 'Other world', '00000000-0000-0000-0000-00000000b002', 'draft');

-- The column -------------------------------------------------------------------
select has_column('public', 'worlds', 'banner_path', 'worlds have a banner path');
select col_is_null('public', 'worlds', 'banner_path', 'a world may have no banner');
select col_type_is('public', 'worlds', 'banner_path', 'text', 'the banner path is text');

select throws_ok(
  $$ update public.worlds set banner_path = '9502/a.webp' where id = 9501 $$,
  '23514', null, 'a world cannot point to another world''s banner');
select throws_ok(
  $$ update public.worlds set banner_path = 'a.webp' where id = 9501 $$,
  '23514', null, 'a banner is inside its world''s folder');
select throws_ok(
  format($$ update public.worlds set banner_path = '9501/%s' where id = 9501 $$, repeat('a', 128)),
  '23514', null, 'a banner path is at most 128 characters');
select lives_ok(
  $$ update public.worlds set banner_path = '9501/a.webp' where id = 9501 $$,
  'a world points to a banner in its folder');

-- The bucket -------------------------------------------------------------------
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'world-banners' $$,
  $$ values (true, 3145728::bigint, array['image/webp', 'image/jpeg', 'image/png']) $$,
  'the bucket is public, with a 3 MiB limit, for WebP, JPEG and PNG images');
select policies_are(
  'storage', 'objects',
  array[
    'Allow GMs to see their world banners',
    'Allow GMs to add world banners',
    'Allow GMs to delete their world banners',
    'Banned accounts cannot add banners',
    'Allow GMs to see their characters'' portraits',
    'Allow GMs to add portraits to their characters',
    'Allow GMs to delete their characters'' portraits',
    'Banned accounts cannot add portraits'
  ],
  'storage objects have exactly the expected policies'
);

-- Banner files -----------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000b001');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('world-banners', '9501/00000000-0000-4000-8000-00000000000a.webp') $$,
  'the GM can add a banner to their world');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('world-banners', '9502/00000000-0000-4000-8000-00000000000a.webp') $$,
  '42501', null, 'the GM cannot add a banner to another user''s world');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('world-banners', 'a.webp') $$,
  '42501', null, 'a banner outside a world folder is refused');
select results_eq(
  $$ select name from storage.objects where bucket_id = 'world-banners' $$,
  array['9501/00000000-0000-4000-8000-00000000000a.webp'], 'the GM sees their world''s banner');

select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('world-banners', %L) $$, file),
  '42501', null, 'refused file name: ' || file)
from unnest(array['9501/a.webp', '9501/00000000-0000-4000-8000-00000000000d.gif', '9501/00000000-0000-4000-8000-00000000000d.webp?x=1', '9501/sub/00000000-0000-4000-8000-00000000000d.webp']) file;
insert into storage.objects (bucket_id, name) values
  ('world-banners', '9501/00000000-0000-4000-8000-00000000000e.webp'), ('world-banners', '9501/00000000-0000-4000-8000-00000000000f.jpg');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('world-banners', '9501/00000000-0000-4000-8000-00000000000d.png') $$,
  '42501', null, 'a world has at most 3 banner files');
reset role;
set local storage.allow_delete_query = 'true';
delete from storage.objects where name in ('9501/00000000-0000-4000-8000-00000000000e.webp', '9501/00000000-0000-4000-8000-00000000000f.jpg');
set local storage.allow_delete_query = 'false';

insert into storage.objects (bucket_id, name, owner_id)
  select 'world-banners', '9599/' || gen_random_uuid() || '.webp', '00000000-0000-0000-0000-00000000b001' from generate_series(1, 149)
  union all
  select 'world-banners', '9598/' || gen_random_uuid() || '.webp', '00000000-0000-0000-0000-00000000b002' from generate_series(1, 5);
select pg_temp.as_user('00000000-0000-0000-0000-00000000b001');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values ('world-banners', '9501/00000000-0000-4000-8000-00000000000e.webp', auth.uid()::text) $$,
  'an account may have 150 banner files, other people''s not counted');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values ('world-banners', '9501/00000000-0000-4000-8000-00000000000f.webp', auth.uid()::text) $$,
  '42501', null, 'but no more, even when the worlds of the others are gone');
reset role;
set local storage.allow_delete_query = 'true';
delete from storage.objects where name like '9599/%' or name like '9598/%' or name = '9501/00000000-0000-4000-8000-00000000000e.webp';
set local storage.allow_delete_query = 'false';

select pg_temp.as_user('00000000-0000-0000-0000-00000000b002');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('world-banners', '9501/00000000-0000-4000-8000-00000000000b.webp') $$,
  '42501', null, 'other users cannot add a banner to the GM''s world, even a published one');
select is_empty(
  $$ select name from storage.objects where bucket_id = 'world-banners' and name like '9501/%' $$,
  'other users do not list the GM''s banners (they load them by public URL)');

select pg_temp.as_anon();
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('world-banners', '9501/00000000-0000-4000-8000-00000000000c.webp') $$,
  '42501', null, 'visitors cannot add banners');

-- Storage refuses deletes in SQL (the app deletes through the Storage API) unless this is set:
-- set here to test who the delete policy lets through
set local storage.allow_delete_query = 'true';

select pg_temp.as_user('00000000-0000-0000-0000-00000000b002');
select results_eq(
  $$ with d as (delete from storage.objects where bucket_id = 'world-banners' and name like '9501/%' returning 1) select count(*)::int from d $$,
  array[0], 'other users cannot delete the GM''s banners');

select pg_temp.as_user('00000000-0000-0000-0000-00000000b001');
select results_eq(
  $$ with d as (delete from storage.objects where bucket_id = 'world-banners' and name like '9501/%' returning 1) select count(*)::int from d $$,
  array[1], 'the GM can delete their world''s banner');

select pg_temp.as_admin();
select * from finish();
rollback;
