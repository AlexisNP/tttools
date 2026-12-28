begin;
select no_plan();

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
create function pg_temp.file(target int, letter text default 'a', extension text default 'webp') returns text language sql immutable as $$
  select format('%s/00000000-0000-4000-8000-00000000000%s.%s', target, letter, extension)
$$;
create function pg_temp.add(path text) returns text language sql immutable as $$
  select format('insert into storage.objects (bucket_id, name, owner_id) values (%L, %L, auth.uid()::text)', 'character-portraits', path)
$$;
create function pg_temp.deleted(target int) returns int language plpgsql as $$
declare
  result int;
begin
  delete from storage.objects where bucket_id = 'character-portraits' and name like target || '/%';
  get diagnostics result = row_count;
  return result;
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000f801', 'gm-portraits@test.local'),
  ('00000000-0000-0000-0000-00000000f802', 'other-portraits@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (92801, 'GM world', '00000000-0000-0000-0000-00000000f801', 'published'),
  (92802, 'Other world', '00000000-0000-0000-0000-00000000f802', 'published');
insert into public.characters (id, name, world_id, hidden) values
  (92811, 'Ysolde', 92801, false), (92812, 'Hask', 92801, true), (92821, 'Elsewhere', 92802, false);

-- The column and the bucket --------------------------------------------------------------------
select col_is_null('public', 'characters', 'portrait_path', 'a character may have no portrait');
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'character-portraits' $$,
  $$ values (true, 1048576::bigint, array['image/webp', 'image/jpeg', 'image/png']) $$,
  'the bucket is public, with a 1 MiB limit, for WebP, JPEG and PNG images');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f801');
select lives_ok(format('update public.characters set portrait_path = %L where id = 92811', pg_temp.file(92811)),
  'a character points to a portrait in its folder');
select throws_ok(format('update public.characters set portrait_path = %L where id = 92811', path), '23514', null, 'refused: ' || case_name)
from (values
  ('another character''s portrait', pg_temp.file(92812)),
  ('a file outside the folder', 'a.webp'),
  ('a long path', '92811/' || repeat('a', 128))
) refused (case_name, path);
select throws_ok($$ insert into public.characters (name, world_id, portrait_path) values ('X', 92801, '1/a.webp') $$,
  '42501', null, 'a new character has no portrait yet');

-- Adding files ----------------------------------------------------------------------------------
select lives_ok(pg_temp.add(pg_temp.file(92811)), 'the GM adds a portrait');
select lives_ok(pg_temp.add(pg_temp.file(92812)), 'to a private character too');
select throws_ok(pg_temp.add(path), '42501', null, 'refused file: ' || path)
from unnest(array[
  pg_temp.file(92821), pg_temp.file(1), 'a.webp', '92811/a.webp', pg_temp.file(92811, 'b', 'gif'),
  pg_temp.file(92811, 'b') || '?x=1', '92811/sub/00000000-0000-4000-8000-00000000000b.webp'
]) path;
select lives_ok(pg_temp.add(pg_temp.file(92811, 'b', 'jpg')), 'a second file');
select lives_ok(pg_temp.add(pg_temp.file(92811, 'c', 'png')), 'a third file');
select throws_ok(pg_temp.add(pg_temp.file(92811, 'd')), '42501', null, 'a character has at most 3 files');
select results_eq(
  $$ select name from storage.objects where bucket_id = 'character-portraits' and name like '928%' order by name $$,
  array[pg_temp.file(92811), pg_temp.file(92811, 'b', 'jpg'), pg_temp.file(92811, 'c', 'png'), pg_temp.file(92812)],
  'the GM lists their files');

select pg_temp.as_admin();
insert into storage.objects (bucket_id, name, owner_id)
select 'character-portraits', '92899/' || gen_random_uuid() || '.webp', '00000000-0000-0000-0000-00000000f801' from generate_series(1, 995)
union all
select 'character-portraits', '92898/' || gen_random_uuid() || '.webp', '00000000-0000-0000-0000-00000000f802' from generate_series(1, 5)
union all
select 'world-banners', '92897/' || gen_random_uuid() || '.webp', '00000000-0000-0000-0000-00000000f801' from generate_series(1, 5);
select pg_temp.as_user('00000000-0000-0000-0000-00000000f801');
select lives_ok(pg_temp.add(pg_temp.file(92812, 'b')), 'an account may have 1000 portraits, banners and other people''s not counted');
select throws_ok(pg_temp.add(pg_temp.file(92812, 'c')), '42501', null, 'but not one more');

-- Other people ------------------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000f802');
select throws_ok(pg_temp.add(pg_temp.file(92811, 'e')), '42501', null, 'other people add no portrait to someone else''s character');
select is_empty($$ select name from storage.objects where bucket_id = 'character-portraits' and name like '9281%' $$, 'nor list its files');
select is_empty(format('update public.characters set portrait_path = %L where id = 92811 returning id', pg_temp.file(92811, 'b')),
  'nor choose its portrait');
select pg_temp.as_anon();
select throws_ok(pg_temp.add(pg_temp.file(92811, 'e')), '42501', null, 'visitors add no portrait');
select throws_ok('select public.purge_orphaned_portraits()', '42501', null, 'nor run the clean-up');

-- Deleting files ----------------------------------------------------------------------------------
select set_config('storage.allow_delete_query', 'true', true);
select pg_temp.as_user('00000000-0000-0000-0000-00000000f802');
select is(pg_temp.deleted(92811), 0, 'other people delete no file');
select pg_temp.as_admin();
insert into public.account_bans (user_id, reasons) values ('00000000-0000-0000-0000-00000000f801', '{spam}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f801');
select throws_ok(pg_temp.add(pg_temp.file(92812, 'd')), '42501', null, 'a banned GM adds no portrait');
select is(pg_temp.deleted(92811), 3, 'but deletes their files');

-- The clean-up ------------------------------------------------------------------------------------
select pg_temp.as_admin();
delete from storage.objects where name like '9289_/%' or name like '92812/%';
update public.characters set portrait_path = pg_temp.file(92812) where id = 92812;
insert into storage.objects (bucket_id, name, created_at) values
  ('character-portraits', pg_temp.file(92812), now() - interval '3 days'),
  ('character-portraits', pg_temp.file(92812, 'b'), now() - interval '2 days'),
  ('character-portraits', pg_temp.file(92812, 'c'), now()),
  ('character-portraits', pg_temp.file(92890), now()),
  ('character-portraits', '92890/a.webp?x=1', now() - interval '5 days'),
  ('world-banners', pg_temp.file(92890), now() - interval '5 days');
delete from vault.secrets where name in ('project_url', 'secret_key');
select throws_like('select public.purge_orphaned_portraits()', '%project_url and secret_key are needed%', 'the job says which secrets are missing');
select vault.create_secret('http://portraits.test', 'project_url');
select vault.create_secret('test-key', 'secret_key');
select public.purge_orphaned_portraits();
select results_eq(
  $$ select method::text, url, headers ->> 'apikey' from net.http_request_queue where url like 'http://portraits.test/%/928%' order by url $$,
  format($$ values ('DELETE', %L, 'test-key'), ('DELETE', %L, 'test-key') $$,
    'http://portraits.test/storage/v1/object/character-portraits/' || pg_temp.file(92812, 'b'),
    'http://portraits.test/storage/v1/object/character-portraits/' || pg_temp.file(92890)),
  'only files whose character is gone, or left unused for a day, are sent for deletion');

select * from finish();
rollback;
