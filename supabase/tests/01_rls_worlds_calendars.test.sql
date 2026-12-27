-- RLS: worlds, calendars and months, for a visitor, the GM and another user.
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

-- Fixtures: a GM with a published and a draft world, each with one calendar and one month
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a001', 'gm@test.local'),
  ('00000000-0000-0000-0000-00000000a002', 'other@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9001, 'Published world', '00000000-0000-0000-0000-00000000a001', 'published'),
  (9002, 'Draft world', '00000000-0000-0000-0000-00000000a001', 'draft');
insert into public.calendars (id, name, world_id, today, state) values
  (9101, 'Published calendar', 9001, '{"day":1,"month":0,"year":1}', 'published'),
  (9102, 'Draft calendar in a published world', 9001, '{"day":1,"month":0,"year":1}', 'draft'),
  (9103, 'Published calendar in a draft world', 9002, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_months (name, days, position, calendar_id) values
  ('Primo', 30, 0, 9101), ('Primo', 30, 0, 9102), ('Primo', 30, 0, 9103);

-- Worlds ---------------------------------------------------------------------
select pg_temp.as_anon();
select results_eq('select id from public.worlds where id between 9000 and 9199 order by id', array[9001::bigint],
  'visitors see published worlds only');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select results_eq('select id from public.worlds where id between 9000 and 9199 order by id', array[9001::bigint],
  'other users see published worlds only');
select throws_ok(
  $$ insert into public.worlds (name, gm_id) values ('Stolen', '00000000-0000-0000-0000-00000000a001') $$,
  '42501', null, 'users cannot create a world for someone else');
select results_eq($$ with u as (update public.worlds set name = 'Hacked' where id = 9001 returning 1) select count(*)::int from u $$,
  array[0], 'other users cannot rename a world');
select results_eq($$ with d as (delete from public.worlds where id = 9001 returning 1) select count(*)::int from d $$,
  array[0], 'other users cannot delete a world');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');
select results_eq('select id from public.worlds where id between 9000 and 9199 order by id', array[9001::bigint, 9002::bigint],
  'the GM sees their draft world too');
select lives_ok(
  $$ insert into public.worlds (name, gm_id) values ('New world', '00000000-0000-0000-0000-00000000a001') $$,
  'the GM can create a world');
select results_eq($$ with u as (update public.worlds set name = 'Renamed' where id = 9002 returning 1) select count(*)::int from u $$,
  array[1], 'the GM can rename their world');

-- Calendars --------------------------------------------------------------------
select pg_temp.as_anon();
select results_eq('select id from public.calendars where id between 9000 and 9199 order by id', array[9101::bigint],
  'visitors see published calendars of published worlds only');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select results_eq('select id from public.calendars where id between 9000 and 9199 order by id', array[9101::bigint],
  'other users see published calendars of published worlds only');
select throws_ok(
  $$ insert into public.calendars (name, world_id, today) values ('Intruder', 9001, '{"day":1,"month":0,"year":1}') $$,
  '42501', null, 'other users cannot add a calendar to a world');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');
select results_eq('select id from public.calendars where id between 9000 and 9199 order by id',
  array[9101::bigint, 9102::bigint, 9103::bigint], 'the GM sees all their calendars');
select lives_ok(
  $$ insert into public.calendars (name, world_id, today) values ('Lunar', 9001, '{"day":1,"month":0,"year":1}') $$,
  'the GM can add a calendar to their world');

-- Months -----------------------------------------------------------------------
select pg_temp.as_anon();
select results_eq('select calendar_id from public.calendar_months where calendar_id between 9000 and 9199 order by 1',
  array[9101::bigint], 'visitors see the months of public calendars only');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select throws_ok(
  $$ insert into public.calendar_months (name, days, position, calendar_id) values ('Extra', 30, 1, 9101) $$,
  '42501', null, 'other users cannot add months');
select results_eq($$ with d as (delete from public.calendar_months where calendar_id = 9101 returning 1) select count(*)::int from d $$,
  array[0], 'other users cannot delete months');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');
select results_eq('select calendar_id from public.calendar_months where calendar_id between 9000 and 9199 order by 1',
  array[9101::bigint, 9102::bigint, 9103::bigint], 'the GM sees the months of all their calendars');
select lives_ok(
  $$ insert into public.calendar_months (name, days, position, calendar_id) values ('Secundo', 28, 1, 9102) $$,
  'the GM can add a month to a draft calendar');

select pg_temp.as_admin();
select * from finish();
rollback;
