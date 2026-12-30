-- Calendar moons: the table and its checks, who sees and changes moons (hidden ones are the GM's
-- own), and update_calendar_moons replacing a calendar's moons.
begin;
select no_plan();

select has_table('public', 'calendar_moons', 'calendars have moons');
select columns_are('public', 'calendar_moons',
  array['id', 'name', 'cycle', 'shift', 'rounding', 'color', 'shadow_color', 'hidden', 'calendar_id',
    'updated_at'],
  'moons have exactly the expected columns');
select col_type_is('public', 'calendar_moons', 'cycle', 'numeric(8,2)', 'cycles are kept to hundredths of a day');
select col_default_is('public', 'calendar_moons', 'shift', '0', 'moons are not shifted by default');
select col_default_is('public', 'calendar_moons', 'rounding', 'round'::text, 'phases are rounded by default');
select col_default_is('public', 'calendar_moons', 'hidden', 'false', 'moons are public by default');
select policies_are(
  'public', 'calendar_moons',
  array[
    'Allow anonymous access to public moons in published calendars',
    'Allow GMs to see their calendar''s moons',
    'Allow GMs to add moons to their calendars',
    'Allow GMs to update their calendar''s moons',
    'Allow GMs to delete their calendar''s moons',
    'Banned accounts cannot post'
  ],
  'moons have exactly the expected policies'
);
select has_function('public', 'update_calendar_moons', array['bigint', 'jsonb'],
  'update_calendar_moons exists');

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
  ('00000000-0000-0000-0000-00000000d001', 'gm-moons@test.local'),
  ('00000000-0000-0000-0000-00000000d002', 'other-moons@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9907, 'World', '00000000-0000-0000-0000-00000000d001', 'published'),
  (9908, 'Draft world', '00000000-0000-0000-0000-00000000d001', 'draft');
insert into public.calendars (id, name, world_id, today, state) values
  (9993, 'Calendar', 9907, '{"day":1,"month":0,"year":1}', 'published'),
  (9994, 'Draft calendar', 9907, '{"day":1,"month":0,"year":1}', 'draft'),
  (9995, 'Calendar of a draft world', 9908, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_moons (id, name, cycle, hidden, calendar_id) values
  (99401, 'Semetos', 10, false, 9993),
  (99402, 'Nox', 45, true, 9993),
  (99403, 'Draft moon', 12, false, 9994),
  (99404, 'Moon of a draft world', 12, false, 9995);

-- Checks ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, calendar_id) values ('   ', 10, 9993) $$,
  '23514', null, 'moon names cannot be blank');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, calendar_id) values (repeat('x', 65), 10, 9993) $$,
  '23514', null, 'moon names are limited to 64 characters');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, calendar_id) values ('x' || repeat(' ', 64), 10, 9993) $$,
  '23514', null, 'spaces around a moon name count');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, calendar_id) values (E'\t\n', 10, 9993) $$,
  '23514', null, 'tabs and line breaks do not make a moon name');
select lives_ok(
  $$ insert into public.calendar_moons (id, name, cycle, calendar_id) values (99405, repeat('x', 64), 10, 9993) $$,
  'a moon name can have 64 characters');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, calendar_id) values ('Ilia', 0.99, 9993) $$,
  '23514', null, 'a cycle lasts at least a day');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, calendar_id) values ('Ilia', 100000.01, 9993) $$,
  '23514', null, 'a cycle lasts at most 100000 days');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, shift, calendar_id) values ('Ilia', 10, -100001, 9993) $$,
  '23514', null, 'shifts are limited to 100000 days either way');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, rounding, calendar_id) values ('Ilia', 10, 'trunc', 9993) $$,
  '23514', null, 'the rounding rule is floor, round or ceil');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, color, calendar_id) values ('Ilia', 10, '#FEFCE8', 9993) $$,
  '23514', null, 'colours are stored in lower case');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, shadow_color, calendar_id) values ('Ilia', 10, 'lime', 9993) $$,
  '23514', null, 'shadow colours are "#rrggbb"');
select results_eq(
  $$ with i as (
       insert into public.calendar_moons (name, cycle, calendar_id) values ('Ilia', 29.53, 9993)
       returning cycle, shift, rounding, color, shadow_color, hidden
     ) select * from i $$,
  $$ values (29.53::numeric, 0, 'round', '#fefce8', '#334155', false) $$,
  'a moon gets the defaults of models/Moon.ts');
delete from public.calendar_moons where id = 99405 or name = 'Ilia';

-- Who sees moons -------------------------------------------------------------------
select pg_temp.as_anon();
select results_eq('select id from public.calendar_moons where id >= 99400 order by id', array[99401::bigint],
  'visitors see the public moons of published calendars in published worlds only');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, calendar_id) values ('Spam', 10, 9993) $$,
  '42501', null, 'visitors cannot add moons');

select pg_temp.as_user('00000000-0000-0000-0000-00000000d002');
select results_eq('select id from public.calendar_moons where id >= 99400 order by id', array[99401::bigint],
  'other users do not see hidden moons nor those of draft calendars');
select throws_ok(
  $$ insert into public.calendar_moons (name, cycle, calendar_id) values ('Spam', 10, 9993) $$,
  '42501', null, 'other users cannot add moons');
select results_eq($$ with u as (update public.calendar_moons set name = 'Hacked' where id = 99401 returning 1) select count(*)::int from u $$,
  array[0], 'other users cannot edit moons');
select results_eq($$ with d as (delete from public.calendar_moons where id = 99401 returning 1) select count(*)::int from d $$,
  array[0], 'other users cannot delete moons');

select pg_temp.as_user('00000000-0000-0000-0000-00000000d001');
select results_eq('select id from public.calendar_moons where id >= 99400 order by id',
  array[99401::bigint, 99402::bigint, 99403::bigint, 99404::bigint],
  'the GM sees all their moons, hidden ones and those of drafts included');

-- update_calendar_moons --------------------------------------------------------------
select lives_ok(
  $$ select public.update_calendar_moons(9993, '[
    {"name": " Ilia ", "cycle": 29.53, "shift": -7, "rounding": "floor", "color": "#DDD6FE", "shadowColor": "#3b2f7a", "hidden": true},
    {"name": "Semetos", "cycle": 10},
    {"name": "Arwen", "cycle": 12.5, "rounding": "ceil"}
  ]') $$,
  'the GM can replace their moons');
select results_eq(
  $$ select name, cycle, shift, rounding, color, shadow_color, hidden from public.calendar_moons
     where calendar_id = 9993 order by id $$,
  $$ values
    ('Ilia', 29.53::numeric, -7, 'floor', '#ddd6fe', '#3b2f7a', true),
    ('Semetos', 10::numeric, 0, 'round', '#fefce8', '#334155', false),
    ('Arwen', 12.5::numeric, 0, 'ceil', '#fefce8', '#334155', false) $$,
  'moons are stored in the order sent (names trimmed, colours in lower case), with defaults');
select results_eq(
  $$ select count(*)::int from public.calendar_moons where id in (99401, 99402) $$,
  array[0], 'the former moons are gone');

select lives_ok(
  $$ select public.update_calendar_moons(9993, '[]') $$,
  'the GM can delete every moon');
select results_eq(
  $$ select count(*)::int from public.calendar_moons where calendar_id = 9993 $$,
  array[0], 'no moons left');

select throws_ok(
  $$ select public.update_calendar_moons(9993, '[{"name": "Ilia", "cycle": 10}, {"name": " ilia", "cycle": 12}]') $$,
  '23505', 'same_moon_name', 'names are distinct, trimmed and ignoring case');
select throws_ok(
  $$ select public.update_calendar_moons(9993, (
    select jsonb_agg(jsonb_build_object('name', 'Moon ' || i, 'cycle', 10)) from generate_series(1, 13) as i
  )) $$,
  '22023', 'too_many_moons', 'a calendar has at most 12 moons');
select lives_ok(
  $$ select public.update_calendar_moons(9993, (
    select jsonb_agg(jsonb_build_object('name', 'Moon ' || i, 'cycle', 10)) from generate_series(1, 12) as i
  )) $$,
  'a calendar can have 12 moons');
select throws_ok(
  $$ select public.update_calendar_moons(9993, '[{"name": "  ", "cycle": 10}]') $$,
  '23514', null, 'names cannot be blank');
select throws_ok(
  $$ select public.update_calendar_moons(9993, '[{"name": "Ilia", "cycle": 0}]') $$,
  '23514', null, 'cycles are checked');
select results_eq(
  $$ select count(*)::int from public.calendar_moons where calendar_id = 9993 $$,
  array[12], 'a refused update leaves the moons as they were');
select throws_ok(
  $$ select public.update_calendar_moons(9999, '[]') $$,
  'P0002', 'calendar_not_found', 'the calendar must exist');

select pg_temp.as_user('00000000-0000-0000-0000-00000000d002');
select throws_ok(
  $$ select public.update_calendar_moons(9993, '[]') $$,
  'P0002', 'calendar_not_found', 'other users cannot change the moons of a calendar they see');

select pg_temp.as_admin();
select results_eq(
  $$ select calendar_id, count(*)::int from public.calendar_moons where calendar_id in (9993, 9994)
     group by calendar_id order by calendar_id $$,
  $$ values (9993::bigint, 12), (9994::bigint, 1) $$,
  'the moons stay as they were');

select * from finish();
rollback;
