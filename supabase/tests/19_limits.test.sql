begin;
select no_plan();
create function pg_temp.as_user(uid uuid, user_role text default 'user') returns void language plpgsql as $$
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

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000d001', 'gm@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9701, 'World', '00000000-0000-0000-0000-00000000d001', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9711, 'Calendar', 9701, '{"day":1,"month":0,"year":1}', 'published'),
  (9712, 'Second calendar', 9701, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_months (id, name, days, position, calendar_id) values (9713, 'Primo', 30, 0, 9711);

select pg_temp.as_user('00000000-0000-0000-0000-00000000d001');

select throws_ok(
  format('insert into public.calendar_events (title, start_date, calendar_id) values (%L, %L, 9711)', 'E', d),
  '23514', null, 'refused start date: ' || d)
from unnest(array[
  '{"day":1,"month":0,"year":"x"}', '{"day":1,"month":0}', '{"day":1,"month":0,"year":null}',
  '{"day":1.5,"month":0,"year":1}', '{"day":0,"month":0,"year":1}', '{"day":1,"month":-2,"year":1}',
  '{"day":1,"month":50,"year":1}', '{"day":1,"month":0,"year":1000001}', '{"day":1,"month":0,"year":-1000001}',
  'null', '[]', '"x"'
]) d;
select lives_ok(
  format('insert into public.calendar_events (title, start_date, end_date, repeat, calendar_id) values (%L, %L, %L, %L, 9711)', 'E', s, e, r),
  'accepted dates: ' || concat_ws(' ', s, e, r))
from (values
  ('{"day":1,"month":0,"year":1000000}', null, null),
  ('{"day":1,"month":-1,"year":-1000000}', 'null', '{"unit":"year","every":1,"until":null}'),
  ('{"day":1,"month":0,"year":1}', '{"day":2,"month":0,"year":1}', '{"unit":"year","every":1,"until":{"day":1,"month":0,"year":5}}')
) v(s, e, r);
select throws_ok($$ insert into public.calendar_events (title, start_date, end_date, calendar_id) values ('E', '{"day":1,"month":0,"year":1}', '{"day":1,"month":0,"year":"x"}', 9711) $$,
  '23514', null, 'refused end date');
select throws_ok($$ insert into public.calendar_events (title, start_date, repeat, calendar_id) values ('E', '{"day":1,"month":0,"year":1}', '{"unit":"year","every":1,"until":{"day":1,"month":0,"year":2000000}}', 9711) $$,
  '23514', null, 'refused last date of a repeat');
select throws_ok($$ update public.calendars set today = '{"day":1,"month":0,"year":"x"}' where id = 9711 $$,
  '23514', null, 'refused today');
select throws_ok($$ update public.calendars set eras = '[{"name":"A","acronym":"A","start":{"day":1,"month":0,"year":1000001},"resetYears":false,"endsYear":false}]' where id = 9711 $$,
  '23514', null, 'refused era year');
select lives_ok($$ update public.calendars set eras = '[{"name":"A","acronym":"A","start":{"day":1,"month":0,"year":1000000},"resetYears":false,"endsYear":false}]' where id = 9711 $$,
  'accepted era year');

select throws_ok($$ insert into public.calendar_months (name, days, position, calendar_id) values ('M', 1001, 1, 9711) $$,
  '23514', null, 'a month has at most 1000 days');
select lives_ok($$ insert into public.calendar_months (name, days, position, calendar_id) values ('M', 1000, 1, 9711) $$,
  'a month may have 1000 days');
select throws_ok($$ insert into public.calendar_months (name, days, position, calendar_id) values (repeat('x', 65), 30, 1, 9711) $$,
  '23514', null, 'a month name has at most 64 characters');
select throws_ok($$ update public.worlds set name = repeat('x', 121) where id = 9701 $$,
  '23514', null, 'a world name has at most 120 characters');
select throws_ok($$ insert into public.calendar_events (title, description, start_date, calendar_id) values ('E', repeat('x', 2401), '{"day":1,"month":0,"year":1}', 9711) $$,
  '23514', null, 'an event description has at most 2400 characters');
select lives_ok($$ insert into public.calendar_events (title, description, location, start_date, calendar_id) values (repeat('x', 120), repeat('x', 2400), repeat('x', 160), '{"day":1,"month":0,"year":1}', 9711) $$,
  'an event description may have 2400 characters');
select throws_ok($$ insert into public.calendar_events (title, start_date, calendar_id) values (repeat('x', 121), '{"day":1,"month":0,"year":1}', 9711) $$,
  '23514', null, 'an event title still has at most 120 characters');
select throws_ok($$ insert into public.calendar_events (title, location, start_date, calendar_id) values ('E', repeat('x', 161), '{"day":1,"month":0,"year":1}', 9711) $$,
  '23514', null, 'an event place still has at most 160 characters');
select throws_ok($$ update public.worlds set description = repeat('x', 5001) where id = 9701 $$,
  '23514', null, 'a world description has at most 5000 characters');
select throws_ok($$ update public.calendars set name = repeat('x', 121) where id = 9711 $$,
  '23514', null, 'a calendar name has at most 120 characters');

select lives_ok($$ insert into public.calendar_months (name, days, position, calendar_id) select 'M', 30, n, 9712 from generate_series(1, 50) n $$,
  'a calendar may have 50 months');
select throws_ok($$ insert into public.calendar_months (name, days, position, calendar_id) values ('M', 30, 51, 9712) $$,
  '54000', 'too_many_rows', 'but not one more');
select pg_temp.as_admin();
select throws_ok($$ update public.calendar_months set calendar_id = 9712 where id = 9713 $$,
  '54000', 'too_many_rows', 'nor one moved from another calendar');
select is(
  (select string_agg(c.relname || ' ' || replace(encode(t.tgargs, 'escape'), '\000', ' '), ', ' order by c.relname collate "C")
   from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname = name),
  'calendar_event_categories calendar_id 50 , calendar_event_categories_links calendar_event_id 10 , calendar_events calendar_id 5000 , calendar_months calendar_id 50 , '
  'calendar_moons calendar_id 12 , calendars world_id 50 , character_categories world_id 50 , character_categories_links character_id 10 , character_relationships character_id 50 , character_sections character_id 20 , characters world_id 2000 , relationship_map_items map_id 200 , relationship_maps world_id 50 , worlds gm_id 50 ',
  'every table people fill has its limit: ' || name)
from unnest(array['limit_rows_insert', 'limit_rows_update']) name;

select * from finish();
rollback;
