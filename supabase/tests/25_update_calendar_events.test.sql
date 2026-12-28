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
  ('00000000-0000-0000-0000-00000000f501', 'gm-bulk@test.local'),
  ('00000000-0000-0000-0000-00000000f502', 'other-bulk@test.local');
insert into public.worlds (id, name, state, gm_id) values
  (92501, 'World', 'published', '00000000-0000-0000-0000-00000000f501');
insert into public.calendars (id, name, world_id, state, today) values
  (92511, 'Tides', 92501, 'published', '{"day":1,"month":0,"year":1}'),
  (92512, 'Elsewhere', 92501, 'published', '{"day":1,"month":0,"year":1}');
insert into public.calendar_event_categories (id, name, calendar_id) values
  (92521, 'Feast', 92511), (92522, 'War', 92511), (92523, 'Feast', 92512);
insert into public.calendar_events (id, title, description, start_date, category, hidden, location, calendar_id) values
  (92531, 'One', 'First', '{"day":1,"month":0,"year":1}', 92521, false, 'Docks', 92511),
  (92532, 'Two', 'Second', '{"day":2,"month":0,"year":1}', null, true, null, 92511),
  (92533, 'Three', 'Third', '{"day":3,"month":0,"year":1}', 92521, false, 'Keep', 92511),
  (92534, 'Elsewhere', null, '{"day":4,"month":0,"year":1}', 92523, false, 'Far', 92512);

create function pg_temp.events() returns jsonb language sql as $$
  select jsonb_object_agg(e.id, jsonb_build_array(e.category, e.hidden, e.location))
  from public.calendar_events e where e.id between 92531 and 92534
$$;
create function pg_temp.others() returns jsonb language sql as $$
  select jsonb_agg(to_jsonb(e) - '{category,hidden,location,updated_at}'::text[] order by e.id)
  from public.calendar_events e where e.id between 92531 and 92534
$$;
create temp table before as select pg_temp.others() as others;
grant select on before to authenticated;

select pg_temp.as_user('00000000-0000-0000-0000-00000000f501');

select lives_ok($$ select public.update_calendar_events(92511, '{92531,92532}', '{"category":92522}') $$,
  'a GM can give several events a category');
select is(pg_temp.events(), '{"92531":[92522,false,"Docks"],"92532":[92522,true,null],
  "92533":[92521,false,"Keep"],"92534":[92523,false,"Far"]}', 'their other fields and the other events are kept');

select lives_ok($$ select public.update_calendar_events(92511, '{92531,92532}', '{"hidden":false}') $$,
  'or a visibility');
select is(pg_temp.events(), '{"92531":[92522,false,"Docks"],"92532":[92522,false,null],
  "92533":[92521,false,"Keep"],"92534":[92523,false,"Far"]}', 'and only that');

select lives_ok($$ select public.update_calendar_events(92511, '{92532,92533}', '{"location":"Ford"}') $$,
  'or a place');
select is(pg_temp.events(), '{"92531":[92522,false,"Docks"],"92532":[92522,false,"Ford"],
  "92533":[92521,false,"Ford"],"92534":[92523,false,"Far"]}', 'and only that');

select lives_ok($$ select public.update_calendar_events(92511, '{92531,92533,92531}',
  '{"category":null,"hidden":true,"location":null}') $$, 'or all three, an event given twice counting once');
select is(pg_temp.events(), '{"92531":[null,true,null],"92532":[92522,false,"Ford"],
  "92533":[null,true,null],"92534":[92523,false,"Far"]}', 'null removes the category and the place');
select is(pg_temp.others(), (select others from before), 'nothing else ever changes');

create temp table saved as select pg_temp.events() as events;

select throws_ok($$ select public.update_calendar_events(92511, '{92531}', '{"category":92523}') $$,
  '22023', 'unknown_category', 'another calendar''s category is refused');
select throws_ok($$ select public.update_calendar_events(92511, '{92531}', '{"category":1}') $$,
  '22023', 'unknown_category', 'so is a category deleted meanwhile');
select throws_ok($$ select public.update_calendar_events(92511, '{92531,92534}', '{"hidden":false}') $$,
  '22023', 'unknown_event', 'so is another calendar''s event');
select throws_ok($$ select public.update_calendar_events(92511, '{92531,1}', '{"hidden":false}') $$,
  '22023', 'unknown_event', 'and an event deleted meanwhile');
select is(pg_temp.events(), (select events from saved), 'and no event is changed');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f502');
select throws_ok($$ select public.update_calendar_events(92511, '{92532}', '{"hidden":true}') $$,
  '22023', 'unknown_event', 'another user cannot change them');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f502', 'moderator');
select throws_ok($$ select public.update_calendar_events(92511, '{92532}', '{"hidden":true}') $$,
  '42501', 'moderators_cannot_edit', 'nor can a moderator');

select pg_temp.as_admin();
insert into public.account_bans (user_id, reasons) values ('00000000-0000-0000-0000-00000000f501', '{spam}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f501');
select throws_ok($$ select public.update_calendar_events(92511, '{92532}', '{"hidden":true}') $$,
  '42501', null, 'nor can a banned GM');

select pg_temp.as_admin();
select is(pg_temp.events(), (select events from saved), 'and the events stay as they were');
select ok(not has_function_privilege('anon', 'public.update_calendar_events(bigint, bigint[], jsonb)', 'execute'),
  'a visitor may not even try');

select * from finish();
rollback;
