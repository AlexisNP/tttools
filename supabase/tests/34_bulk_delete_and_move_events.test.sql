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

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000f601', 'gm-move@test.local'),
  ('00000000-0000-0000-0000-00000000f602', 'other-move@test.local');
insert into public.worlds (id, name, state, gm_id) values
  (94601, 'World', 'published', '00000000-0000-0000-0000-00000000f601');
insert into public.calendars (id, name, world_id, state, today) values
  (94611, 'Tides', 94601, 'published', '{"day":1,"month":0,"year":1}'),
  (94612, 'Elsewhere', 94601, 'published', '{"day":1,"month":0,"year":1}');
insert into public.calendar_events (id, title, start_date, end_date, repeat, orphaned, removed_months, location, calendar_id) values
  (94631, 'One', '{"day":1,"month":0,"year":1}', '{"day":2,"month":0,"year":1}', null, false, null, 'Docks', 94611),
  (94632, 'Two', '{"day":2,"month":0,"year":1}', null, '{"unit":"day","every":3}', false, null, null, 94611),
  (94633, 'Three', '{"day":3,"month":-1,"year":1}', null, null, true, '{"startDate":"Frost"}', null, 94611),
  (94634, 'Elsewhere', '{"day":4,"month":0,"year":1}', null, null, false, null, null, 94612);

create function pg_temp.events() returns jsonb language sql as $$
  select jsonb_object_agg(e.id, jsonb_build_array(e.start_date, e.end_date, e.repeat, e.orphaned, e.removed_months, e.location))
  from public.calendar_events e where e.id between 94631 and 94634
$$;
create temp table before as select pg_temp.events() as events;
grant select on before to authenticated;

select pg_temp.as_user('00000000-0000-0000-0000-00000000f601');
select throws_ok($$ select public.update_calendar_events(94611, '{94631,94632}',
  '{"dates":[{"id":94631,"startDate":{"day":5,"month":0,"year":1}}]}') $$, '22023', 'missing_dates',
  'every event needs its dates');
select throws_ok($$ select public.update_calendar_events(94611, '{94631}',
  '{"dates":[{"id":94632,"startDate":{"day":5,"month":0,"year":1}}]}') $$, '22023', 'missing_dates',
  'and no other event is moved');
select throws_ok($$ select public.update_calendar_events(94611, '{94631}',
  '{"dates":[{"id":94631}]}') $$, '22023', 'missing_dates', 'a start is required');
select throws_ok($$ select public.update_calendar_events(94611, '{94631,94634}',
  '{"dates":[{"id":94631,"startDate":{"day":5,"month":0,"year":1}},{"id":94634,"startDate":{"day":5,"month":0,"year":1}}]}') $$,
  '22023', 'unknown_event', 'another calendar''s event is refused');
select is(pg_temp.events(), (select events from before), 'and nothing is changed');
select lives_ok($$ select public.update_calendar_events(94611, '{94631,94632,94633}', '{"location":"Ford","dates":[
  {"id":94631,"startDate":{"day":5,"month":0,"year":1},"endDate":{"day":6,"month":0,"year":1},"repeat":null},
  {"id":94632,"startDate":{"day":6,"month":0,"year":1},"endDate":null,"repeat":{"unit":"day","every":3}},
  {"id":94633,"startDate":{"day":7,"month":1,"year":1},"endDate":null,"repeat":null}]}') $$, 'a GM moves several events');
select is(pg_temp.events(), '{
  "94631":[{"day":5,"month":0,"year":1},{"day":6,"month":0,"year":1},null,false,null,"Ford"],
  "94632":[{"day":6,"month":0,"year":1},null,{"unit":"day","every":3},false,null,"Ford"],
  "94633":[{"day":7,"month":1,"year":1},null,null,false,null,"Ford"],
  "94634":[{"day":4,"month":0,"year":1},null,null,false,null,null]}', 'their dates, and the other changes, are saved together');
select is((select count(*)::int from public.calendar_events where id between 94631 and 94634 and (end_date::text = 'null' or repeat::text = 'null')),
  0, 'an empty date is stored as SQL null');

select throws_ok($$ select public.delete_calendar_events(94611, '{94631,94634}') $$, '22023', 'unknown_event',
  'another calendar''s event is not deleted');
select is((select count(*)::int from public.calendar_events where id between 94631 and 94634), 4, 'nor any other');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f602');
select throws_ok($$ select public.delete_calendar_events(94611, '{94631}') $$, '22023', 'unknown_event',
  'another account deletes nothing');
select pg_temp.as_anon();
select throws_ok($$ select public.delete_calendar_events(94611, '{94631}') $$, '42501', null, 'a visitor cannot call it');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f601');
select lives_ok($$ select public.delete_calendar_events(94611, '{94631,94632,94631}') $$, 'a GM deletes several events');
select results_eq($$ select id from public.calendar_events where id between 94631 and 94634 order by id $$,
  '{94633,94634}'::bigint[], 'and only those');

select * from finish();
rollback;
