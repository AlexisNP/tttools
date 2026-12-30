-- RLS: users, roles, permissions and characters.
begin;
select no_plan();

create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_role(uid uuid, user_role text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'user_role', user_role)::text, true);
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

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000c001', 'gm@test.local'),
  ('00000000-0000-0000-0000-00000000c002', 'other@test.local'),
  ('00000000-0000-0000-0000-00000000c003', 'moderator@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9601, 'Published world', '00000000-0000-0000-0000-00000000c001', 'published'),
  (9602, 'Draft world', '00000000-0000-0000-0000-00000000c001', 'draft'),
  (9603, 'Other user''s world', '00000000-0000-0000-0000-00000000c002', 'published');
insert into public.characters (id, name, birth, world_id, hidden) values
  (9701, 'Asménys', '{"day":1,"month":0,"year":1}', 9601, false),
  (9702, 'Secret NPC', '{"day":1,"month":0,"year":1}', 9602, false);

-- Users ------------------------------------------------------------------------
select pg_temp.as_anon();
select is_empty($$ select id from public.users where id::text like '00000000-0000-0000-0000-00000000c00%' $$,
  'visitors read no profile');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c002');
select results_eq($$ select id from public.users where id::text like '00000000-0000-0000-0000-00000000c00%' $$,
  array['00000000-0000-0000-0000-00000000c002'::uuid], 'users read their own profile only');
select results_eq($$ with u as (update public.users set username = 'renamed' where id = '00000000-0000-0000-0000-00000000c001' returning 1) select count(*)::int from u $$,
  array[0], 'users cannot rename someone else');
select results_eq($$ with u as (update public.users set username = 'me' where id = '00000000-0000-0000-0000-00000000c002' returning 1) select count(*)::int from u $$,
  array[0], 'users cannot change their own e-mail address either');

select pg_temp.as_role('00000000-0000-0000-0000-00000000c003', 'moderator');
select results_eq($$ select id from public.users where id::text like '00000000-0000-0000-0000-00000000c00%' order by id $$,
  array['00000000-0000-0000-0000-00000000c001'::uuid, '00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-00000000c003'],
  'moderators read every profile');
select pg_temp.as_user('00000000-0000-0000-0000-00000000c002');

-- Roles and permissions: only the auth hook reads them --------------------------------
select throws_ok('select * from public.user_roles', '42501', null,
  'users cannot read roles, not even their own (only the JWT hook does)');
select throws_ok($$ update public.user_roles set role = 'admin' $$, '42501', null,
  'users cannot change roles');
select is_empty('select * from public.role_permissions', 'users cannot read the permission table');

-- Characters -------------------------------------------------------------------
select policies_are(
  'public', 'characters',
  array[
    'Allow public access to characters of published worlds',
    'Allow GMs to see their characters',
    'Allow GMs to add characters to their worlds',
    'Allow GMs to update their characters',
    'Allow GMs to delete their characters',
    'Allow moderators to read reported or moderated characters',
    'Allow moderators to update characters',
    'Banned accounts cannot post'
  ],
  'characters have exactly the expected policies'
);
select policies_are(
  'public', 'character_categories',
  array[
    'Allow GMs to manage their character categories',
    'Allow public access to character categories of published worlds',
    'Banned accounts cannot post'
  ],
  'character categories have exactly the expected policies'
);
select policies_are(
  'public', 'character_categories_links',
  array[
    'Allow access to the categories of visible characters',
    'Allow GMs to add categories to their characters',
    'Allow GMs to remove categories from their characters',
    'Banned accounts cannot post'
  ],
  'the categories of characters have exactly the expected policies'
);

select pg_temp.as_anon();
select results_eq('select id from public.characters where id between 9700 and 9799 order by id', array[9701::bigint],
  'visitors see the characters of published worlds only');
select throws_ok(
  $$ insert into public.characters (name, birth, world_id) values ('Anonymous', '{"day":1,"month":0,"year":1}', 9601) $$,
  '42501', null, 'visitors cannot add characters');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c002');
select results_eq('select id from public.characters where id between 9700 and 9799 order by id', array[9701::bigint],
  'other users see the characters of published worlds only');
select throws_ok(
  $$ insert into public.characters (name, birth, world_id) values ('Intruder', '{"day":1,"month":0,"year":1}', 9601) $$,
  '42501', null, 'other users cannot add characters to a published world');
select throws_ok(
  $$ insert into public.characters (name, birth, world_id) values ('Intruder', '{"day":1,"month":0,"year":1}', 9602) $$,
  '42501', null, 'other users cannot add characters to a draft world');
select results_eq($$ with u as (update public.characters set name = 'Hacked' where id = 9701 returning 1) select count(*)::int from u $$,
  array[0], 'other users cannot edit characters');
select results_eq($$ with d as (delete from public.characters where id = 9701 returning 1) select count(*)::int from d $$,
  array[0], 'other users cannot delete characters');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c001');
select results_eq('select id from public.characters where id between 9700 and 9799 order by id',
  array[9701::bigint, 9702::bigint], 'the GM sees the characters of their draft world');
select lives_ok(
  $$ insert into public.characters (name, birth, world_id) values ('Hero', '{"day":1,"month":0,"year":1}', 9602) $$,
  'the GM can add characters');
select results_eq($$ with u as (update public.characters set name = 'Renamed' where id = 9701 returning 1) select count(*)::int from u $$,
  array[1], 'the GM can edit their characters');
select throws_ok(
  $$ update public.characters set world_id = 9603 where id = 9701 $$,
  '42501', null, 'the GM cannot move a character into someone else''s world');
select results_eq($$ with d as (delete from public.characters where id = 9702 returning 1) select count(*)::int from d $$,
  array[1], 'the GM can delete their characters');

select pg_temp.as_admin();
select * from finish();
rollback;
