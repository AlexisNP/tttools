-- RLS: users, roles, permissions and characters.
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

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000c001', 'gm@test.local'),
  ('00000000-0000-0000-0000-00000000c002', 'other@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9601, 'Published world', '00000000-0000-0000-0000-00000000c001', 'published'),
  (9602, 'Draft world', '00000000-0000-0000-0000-00000000c001', 'draft');
insert into public.characters (id, name, birth, world_id) values
  (9701, 'Asménys', '{"day":1,"month":0,"year":1}', 9601),
  (9702, 'Secret NPC', '{"day":1,"month":0,"year":1}', 9602);

-- Users ------------------------------------------------------------------------
select pg_temp.as_anon();
select ok((select count(*) from public.users where id = '00000000-0000-0000-0000-00000000c001') = 1,
  'profiles are public');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c002');
select results_eq($$ with u as (update public.users set username = 'renamed' where id = '00000000-0000-0000-0000-00000000c001' returning 1) select count(*)::int from u $$,
  array[0], 'users cannot rename someone else');
select results_eq($$ with u as (update public.users set username = 'me' where id = '00000000-0000-0000-0000-00000000c002' returning 1) select count(*)::int from u $$,
  array[1], 'users can rename themselves');

-- Roles and permissions: only the auth hook reads them --------------------------------
select throws_ok('select * from public.user_roles', '42501', null,
  'users cannot read roles, not even their own (only the JWT hook does)');
select throws_ok($$ update public.user_roles set role = 'admin' $$, '42501', null,
  'users cannot change roles');
select is_empty('select * from public.role_permissions', 'users cannot read the permission table');

-- Characters -------------------------------------------------------------------
select pg_temp.as_anon();
select results_eq('select id from public.characters where id >= 9700 order by id', array[9701::bigint],
  'visitors see the characters of published worlds only');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c002');
select results_eq('select id from public.characters where id >= 9700 order by id', array[9701::bigint],
  'other users see the characters of published worlds only');
select throws_ok(
  $$ insert into public.characters (name, birth, world_id) values ('Intruder', '{"day":1,"month":0,"year":1}', 9602) $$,
  '42501', null, 'other users cannot add characters to a draft world');

select results_eq($$ with u as (update public.characters set name = 'Hacked' where id = 9701 returning 1) select count(*)::int from u $$,
  array[0], 'other users cannot edit characters');

-- Known gaps in the character policies:
-- the insert check only requires the world to be visible (not owned), so anyone can add characters
-- to someone else's published world; and the update policy has no USING clause and there is no
-- delete policy, so nobody, the GM included, can edit or delete characters.
select todo('character inserts do not check the GM yet', 2);
select throws_ok(
  $$ insert into public.characters (name, birth, world_id) values ('Intruder', '{"day":1,"month":0,"year":1}', 9601) $$,
  '42501', null, 'other users cannot add characters to a published world');
select pg_temp.as_anon();
select throws_ok(
  $$ insert into public.characters (name, birth, world_id) values ('Anonymous', '{"day":1,"month":0,"year":1}', 9601) $$,
  '42501', null, 'visitors cannot add characters');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c001');
select results_eq('select id from public.characters where id >= 9700 order by id',
  array[9701::bigint, 9702::bigint], 'the GM sees the characters of their draft world');
select lives_ok(
  $$ insert into public.characters (name, birth, world_id) values ('Hero', '{"day":1,"month":0,"year":1}', 9602) $$,
  'the GM can add characters');
select todo('characters have no working update or delete policy for GMs yet', 2);
select results_eq($$ with u as (update public.characters set name = 'Renamed' where id = 9702 returning 1) select count(*)::int from u $$,
  array[1], 'the GM can edit their characters');
select results_eq($$ with d as (delete from public.characters where id = 9702 returning 1) select count(*)::int from d $$,
  array[1], 'the GM can delete their characters');

select pg_temp.as_admin();
select * from finish();
rollback;
