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
  ('00000000-0000-0000-0000-00000000fd01', 'gm-lost@test.local'),
  ('00000000-0000-0000-0000-00000000fd02', 'other-lost@test.local'),
  ('00000000-0000-0000-0000-00000000fd03', 'mod-lost@test.local');
insert into public.worlds (id, name, state, gm_id) values
  (99001, 'World', 'published', '00000000-0000-0000-0000-00000000fd01');
insert into public.calendars (id, name, world_id, state, today) values
  (99011, 'Tides', 99001, 'published', '{"day":1,"month":0,"year":1}');
insert into public.calendar_event_categories (id, name, calendar_id) values (99021, 'Feast', 99011);
insert into public.calendar_events (id, title, calendar_id, start_date, orphaned) values
  (99031, 'Dated', 99011, '{"day":1,"month":0,"year":1}', false),
  (99032, 'Lost', 99011, '{"day":1,"month":-1,"year":1}', true);
insert into public.calendar_event_categories_links (calendar_event_id, calendar_event_category_id) values
  (99031, 99021), (99032, 99021);

create function pg_temp.seen() returns text language sql as $$
  select format('events %s | links %s',
    (select string_agg(title, ', ' order by id) from public.calendar_events where calendar_id = 99011),
    (select string_agg(calendar_event_id::text, ', ' order by calendar_event_id)
      from public.calendar_event_categories_links where calendar_event_id in (99031, 99032)))
$$;

select pg_temp.as_anon();
select is(pg_temp.seen(), 'events Dated | links 99031', 'visitors see neither an event with a lost date nor its categories');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fd02');
select is(pg_temp.seen(), 'events Dated | links 99031', 'other users see the same');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fd03', 'moderator');
select is((select count(*) from public.calendar_events where calendar_id = 99011)::int, 2, 'moderators still see it');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fd01');
select is(pg_temp.seen(), 'events Dated, Lost | links 99031, 99032', 'so does its GM');
select lives_ok(
  $$ update public.calendar_events set start_date = '{"day":2,"month":0,"year":1}', orphaned = false where id = 99032 $$,
  'the GM gives it a date'
);
select pg_temp.as_anon();
select is(pg_temp.seen(), 'events Dated, Lost | links 99031, 99032', 'and visitors see it again');

select pg_temp.as_admin();
select * from finish();
rollback;
