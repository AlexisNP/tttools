-- Event categories: the `hidden` flag and the check on names, and update_calendar_categories
-- replacing a calendar's categories.
begin;
select no_plan();

select has_column('public', 'calendar_event_categories', 'hidden', 'categories can be hidden');
select col_type_is('public', 'calendar_event_categories', 'hidden', 'boolean', 'hidden is a boolean');
select col_not_null('public', 'calendar_event_categories', 'hidden', 'hidden is never null');
select col_default_is('public', 'calendar_event_categories', 'hidden', 'false', 'categories are public by default');
select has_function('public', 'update_calendar_categories', array['bigint', 'jsonb'],
  'update_calendar_categories exists');

create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000c001', 'gm-categories@test.local'),
  ('00000000-0000-0000-0000-00000000c002', 'other-categories@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9906, 'World', '00000000-0000-0000-0000-00000000c001', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9991, 'Calendar', 9906, '{"day":1,"month":0,"year":1}', 'published'),
  (9992, 'Other calendar', 9906, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_event_categories (id, name, color, calendar_id) values
  (99101, 'Naissance', 'white', 9991),
  (99102, 'Décès', 'black', 9991),
  (99103, 'Fête', 'lime', 9991),
  (99201, 'Ailleurs', 'red', 9992);
insert into public.calendar_events (id, title, start_date, calendar_id, category) values
  (99301, 'Birth', '{"day":1,"month":0,"year":1}', 9991, 99101),
  (99302, 'Party', '{"day":2,"month":0,"year":1}', 9991, 99103);
insert into public.calendar_event_categories_links values (99301, 99103);

-- Names ----------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.calendar_event_categories (name, calendar_id) values ('   ', 9991) $$,
  '23514', null, 'category names cannot be blank');
select throws_ok(
  $$ insert into public.calendar_event_categories (name, calendar_id) values (repeat('x', 65), 9991) $$,
  '23514', null, 'category names are limited to 64 characters');
select throws_ok(
  $$ insert into public.calendar_event_categories (name, calendar_id) values ('x' || repeat(' ', 64), 9991) $$,
  '23514', null, 'spaces around a category name count');
select throws_ok(
  $$ insert into public.calendar_event_categories (name, calendar_id) values (E'\t\n', 9991) $$,
  '23514', null, 'tabs and line breaks do not make a category name');
select lives_ok(
  $$ insert into public.calendar_event_categories (id, name, calendar_id) values (99104, repeat('x', 64), 9991) $$,
  'a category name can have 64 characters');
delete from public.calendar_event_categories where id = 99104;

-- update_calendar_categories ----------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000c001');

select lives_ok(
  $$ select public.update_calendar_categories(9991, '[
    {"id": 99101, "name": " Naissances ", "color": "lime", "hidden": true},
    {"id": 99103, "name": "Fête", "color": "lime"},
    {"name": "Bataille", "color": "red"},
    {"name": "Secret", "hidden": true}
  ]') $$,
  'the GM can replace their categories');
select results_eq(
  $$ select name, color::text, hidden from public.calendar_event_categories where calendar_id = 9991 order by name $$,
  $$ values
    ('Bataille', 'red', false),
    ('Fête', 'lime', false),
    ('Naissances', 'lime', true),
    ('Secret', 'black', true) $$,
  'kept categories are updated (names trimmed), new ones added with defaults, the others deleted');
select results_eq(
  $$ select id from public.calendar_event_categories where calendar_id = 9991 and id in (99101, 99102, 99103) order by id $$,
  array[99101::bigint, 99103::bigint], 'kept categories keep their id');
select results_eq(
  $$ select category from public.calendar_events where id = 99301 $$,
  array[99101::bigint], 'events keep their kept category');

select lives_ok(
  $$ select public.update_calendar_categories(9991, '[{"id": 99101, "name": "Naissances"}]') $$,
  'the GM can delete categories that have events');
select results_eq(
  $$ select category from public.calendar_events where id = 99302 $$,
  array[null::bigint], 'events of a deleted category lose it');
select results_eq(
  $$ select count(*)::int from public.calendar_event_categories_links where calendar_event_category_id = 99103 $$,
  array[0], 'a deleted category is no longer a secondary category');
select results_eq(
  $$ select hidden from public.calendar_event_categories where id = 99101 $$,
  array[false], 'a category sent without hidden is public');

select lives_ok(
  $$ select public.update_calendar_categories(9991, '[]') $$,
  'the GM can delete every category');
select results_eq(
  $$ select count(*)::int from public.calendar_event_categories where calendar_id = 9991 $$,
  array[0], 'no categories left');

select throws_ok(
  $$ select public.update_calendar_categories(9991, '[{"name": "Fête"}, {"name": " fête"}]') $$,
  '23505', 'same_category_name', 'names are distinct, trimmed and ignoring case');
select throws_ok(
  $$ select public.update_calendar_categories(9991, '[{"id": 99201, "name": "Ailleurs"}]') $$,
  '22023', 'unknown_category', 'categories of another calendar cannot be kept');
select throws_ok(
  $$ select public.update_calendar_categories(9991, (
    select jsonb_agg(jsonb_build_object('name', 'Category ' || i)) from generate_series(1, 51) as i
  )) $$,
  '22023', 'too_many_categories', 'a calendar has at most 50 categories');
select lives_ok(
  $$ select public.update_calendar_categories(9991, (
    select jsonb_agg(jsonb_build_object('name', 'Category ' || i)) from generate_series(1, 50) as i
  )) $$,
  'a calendar can have 50 categories');
select throws_ok(
  $$ select public.update_calendar_categories(9991, '[{"name": "  "}]') $$,
  '23514', null, 'names cannot be blank');
select throws_ok(
  $$ select public.update_calendar_categories(9999, '[]') $$,
  'P0002', 'calendar_not_found', 'the calendar must exist');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c002');
select throws_ok(
  $$ select public.update_calendar_categories(9992, '[]') $$,
  'P0002', 'calendar_not_found', 'other users cannot change the categories');

select pg_temp.as_admin();
select results_eq(
  $$ select count(*)::int from public.calendar_event_categories where calendar_id = 9992 $$,
  array[1], 'the other calendar keeps its categories');

select * from finish();
rollback;
