-- RLS: calendar events and event categories, for a visitor, the GM and another user.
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
  ('00000000-0000-0000-0000-00000000b001', 'gm@test.local'),
  ('00000000-0000-0000-0000-00000000b002', 'other@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9201, 'World', '00000000-0000-0000-0000-00000000b001', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9301, 'Published', 9201, '{"day":1,"month":0,"year":1}', 'published'),
  (9302, 'Draft', 9201, '{"day":1,"month":0,"year":1}', 'draft');
insert into public.calendar_event_categories (id, name, calendar_id, hidden) values
  (9401, 'Published category', 9301, false),
  (9402, 'Draft category', 9302, false),
  (9403, 'Hidden category', 9301, true);
insert into public.calendar_events (id, title, start_date, calendar_id, hidden, category) values
  (9501, 'Public event', '{"day":1,"month":0,"year":1}', 9301, false, null),
  (9502, 'Hidden event', '{"day":2,"month":0,"year":1}', 9301, true, null),
  (9503, 'Draft calendar event', '{"day":3,"month":0,"year":1}', 9302, false, null),
  (9504, 'Public event of a public category', '{"day":4,"month":0,"year":1}', 9301, false, 9401),
  (9505, 'Event of a hidden category', '{"day":5,"month":0,"year":1}', 9301, false, 9403);

-- Events -----------------------------------------------------------------------
select pg_temp.as_anon();
select results_eq('select id from public.calendar_events where id between 9500 and 9599 order by id', array[9501::bigint, 9504::bigint],
  'visitors see visible events of published calendars only, not those of hidden categories');
select results_eq($$ select c.id from public.calendar_events e join public.calendar_event_categories c on c.id = e.category where e.id = 9504 $$,
  array[9401::bigint], 'visitors see the category of a visible event');

select pg_temp.as_user('00000000-0000-0000-0000-00000000b002');
select results_eq('select id from public.calendar_events where id between 9500 and 9599 order by id', array[9501::bigint, 9504::bigint],
  'other users do not see hidden events, events of hidden categories nor draft calendars');
select throws_ok(
  $$ insert into public.calendar_events (title, start_date, calendar_id) values ('Spam', '{"day":1,"month":0,"year":1}', 9301) $$,
  '42501', null, 'other users cannot add events');
select results_eq($$ with u as (update public.calendar_events set title = 'Hacked' where id = 9501 returning 1) select count(*)::int from u $$,
  array[0], 'other users cannot edit events');
select results_eq($$ with d as (delete from public.calendar_events where id = 9501 returning 1) select count(*)::int from d $$,
  array[0], 'other users cannot delete events');

select pg_temp.as_user('00000000-0000-0000-0000-00000000b001');
select results_eq('select id from public.calendar_events where id between 9500 and 9599 order by id',
  array[9501::bigint, 9502::bigint, 9503::bigint, 9504::bigint, 9505::bigint],
  'the GM sees hidden events, events of hidden categories and draft calendars');
select lives_ok(
  $$ insert into public.calendar_events (title, start_date, calendar_id) values ('Festival', '{"day":5,"month":0,"year":1}', 9302) $$,
  'the GM can add events to a draft calendar');
select results_eq($$ with u as (update public.calendar_events set hidden = false where id = 9502 returning 1) select count(*)::int from u $$,
  array[1], 'the GM can edit their events');
select results_eq($$ with d as (delete from public.calendar_events where id = 9503 returning 1) select count(*)::int from d $$,
  array[1], 'the GM can delete their events');
select throws_ok(
  $$ insert into public.calendar_events (title, start_date, calendar_id) values (repeat('x', 121), '{"day":1,"month":0,"year":1}', 9301) $$,
  '23514', null, 'event titles are limited to 120 characters');

-- Event categories ---------------------------------------------------------------
select pg_temp.as_anon();
select results_eq('select id from public.calendar_event_categories where id >= 9400 order by id', array[9401::bigint],
  'visitors see the public categories of published calendars only');

select pg_temp.as_user('00000000-0000-0000-0000-00000000b002');
select results_eq('select id from public.calendar_event_categories where id >= 9400 order by id', array[9401::bigint],
  'other users see the public categories of published calendars only');
select throws_ok(
  $$ insert into public.calendar_event_categories (name, calendar_id) values ('Spam', 9301) $$,
  '42501', null, 'other users cannot add categories');
select results_eq($$ with u as (update public.calendar_event_categories set name = 'Hacked' where id = 9401 returning 1) select count(*)::int from u $$,
  array[0], 'other users cannot rename categories');

select pg_temp.as_user('00000000-0000-0000-0000-00000000b001');
-- Regression: GMs used to see no categories at all on their draft calendars
select results_eq('select id from public.calendar_event_categories where id >= 9400 order by id',
  array[9401::bigint, 9402::bigint, 9403::bigint], 'the GM sees their hidden categories and those of their draft calendars');
select lives_ok(
  $$ insert into public.calendar_event_categories (name, calendar_id) values ('Fête', 9302) $$,
  'the GM can add categories');
select results_eq($$ with d as (delete from public.calendar_event_categories where id = 9402 returning 1) select count(*)::int from d $$,
  array[1], 'the GM can delete their categories');

select pg_temp.as_user('00000000-0000-0000-0000-00000000b002');
select throws_ok(
  $$ insert into public.calendar_event_categories_links values (9501, 9401) $$,
  '42501', null, 'other users cannot add a category to an event');
select pg_temp.as_user('00000000-0000-0000-0000-00000000b001');
select lives_ok(
  $$ insert into public.calendar_event_categories_links values (9501, 9401) $$,
  'the GM can add a category to an event');

select pg_temp.as_admin();
select * from finish();
rollback;
