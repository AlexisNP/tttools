-- Moderation: who moderates, what hidden content hides, the guard on the moderation columns.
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
  ('00000000-0000-0000-0000-00000000e001', 'gm@test.local'),
  ('00000000-0000-0000-0000-00000000e002', 'other@test.local'),
  ('00000000-0000-0000-0000-00000000e003', 'moderator@test.local');
insert into public.worlds (id, name, gm_id, state, moderation_hidden_at, moderation_note) values
  (9801, 'Published world', '00000000-0000-0000-0000-00000000e001', 'published', null, null),
  (9802, 'Hidden world', '00000000-0000-0000-0000-00000000e001', 'published', now(), '<p>Spam</p>'),
  (9803, 'Draft world', '00000000-0000-0000-0000-00000000e001', 'draft', null, null);
insert into public.calendars (id, name, world_id, today, state, review_status, moderation_hidden_at, updated_at) values
  (9811, 'Published calendar', 9801, '{"day":1,"month":0,"year":1}', 'published', 'pending', null, '2026-01-01'),
  (9812, 'Hidden calendar', 9801, '{"day":1,"month":0,"year":1}', 'published', 'pending', now(), '2026-01-01'),
  (9813, 'Calendar of a hidden world', 9802, '{"day":1,"month":0,"year":1}', 'published', 'pending', null, '2026-01-01'),
  (9814, 'Draft calendar', 9801, '{"day":1,"month":0,"year":1}', 'draft', 'pending', null, '2026-01-01'),
  (9815, 'Rejected calendar', 9801, '{"day":1,"month":0,"year":1}', 'published', 'rejected', null, '2026-01-01');
insert into public.calendar_months (name, days, position, calendar_id) values
  ('Primo', 30, 0, 9811), ('Primo', 30, 0, 9812), ('Primo', 30, 0, 9813), ('Primo', 30, 0, 9814);
insert into public.calendar_event_categories (id, name, calendar_id) values
  (9821, 'Category', 9811), (9822, 'Category of a hidden calendar', 9812);
insert into public.calendar_events (id, title, start_date, calendar_id, hidden, moderation_hidden_at) values
  (9831, 'Public event', '{"day":1,"month":0,"year":1}', 9811, false, null),
  (9832, 'Hidden by a moderator', '{"day":1,"month":0,"year":1}', 9811, false, now()),
  (9833, 'Private event', '{"day":1,"month":0,"year":1}', 9811, true, null),
  (9834, 'Event of a hidden calendar', '{"day":1,"month":0,"year":1}', 9812, false, null),
  (9835, 'Event of a draft calendar', '{"day":1,"month":0,"year":1}', 9814, false, null);

-- Who moderates ----------------------------------------------------------------------------
select pg_temp.as_anon();
select is(public.can_moderate(), false, 'visitors do not moderate');
select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select is(public.can_moderate(), false, 'users do not moderate');
select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select is(public.can_moderate(), true, 'moderators moderate');
select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'admin');
select is(public.can_moderate(), true, 'admins moderate');
select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'sa');
select is(public.can_moderate(), true, 'super admins moderate');

-- What hidden content hides ----------------------------------------------------------------
select pg_temp.as_anon();
select results_eq('select id from public.worlds where id between 9800 and 9899 order by id',
  array[9801::bigint], 'visitors do not see hidden worlds');
select results_eq('select id from public.calendars where id between 9800 and 9899 order by id',
  array[9811::bigint, 9815], 'visitors do not see hidden calendars, nor those of hidden worlds');
select results_eq('select distinct calendar_id from public.calendar_months where calendar_id between 9800 and 9899 order by 1',
  array[9811::bigint], 'visitors do not see the months of hidden calendars');
select results_eq('select id from public.calendar_event_categories where id between 9800 and 9899 order by id',
  array[9821::bigint], 'visitors do not see the categories of hidden calendars');
select results_eq('select id from public.calendar_events where id between 9800 and 9899 order by id',
  array[9831::bigint], 'visitors do not see hidden events, nor those of hidden calendars');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select results_eq('select id from public.worlds where id between 9800 and 9899 order by id',
  array[9801::bigint], 'other users do not see hidden worlds');
select results_eq('select id from public.calendars where id between 9800 and 9899 order by id',
  array[9811::bigint, 9815], 'other users do not see hidden calendars');
select results_eq('select id from public.calendar_events where id between 9800 and 9899 order by id',
  array[9831::bigint], 'other users do not see hidden events');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');
select results_eq('select id from public.worlds where id between 9800 and 9899 order by id',
  array[9801::bigint, 9802, 9803], 'the owner sees their hidden world');
select results_eq('select id from public.calendars where id between 9800 and 9899 order by id',
  array[9811::bigint, 9812, 9813, 9814, 9815], 'the owner sees their hidden calendars');
select results_eq('select distinct calendar_id from public.calendar_months where calendar_id between 9800 and 9899 order by 1',
  array[9811::bigint, 9812, 9813, 9814], 'the owner sees the months of their hidden calendars');
select results_eq('select id from public.calendar_events where id between 9800 and 9899 order by id',
  array[9831::bigint, 9832, 9833, 9834, 9835], 'the owner sees their hidden events');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select results_eq('select id from public.worlds where id between 9800 and 9899 order by id',
  array[9801::bigint, 9802], 'moderators see published worlds, hidden or not, but not drafts');
select results_eq('select id from public.calendars where id between 9800 and 9899 order by id',
  array[9811::bigint, 9812, 9813, 9815], 'moderators see published calendars, hidden or not, but not drafts');
select results_eq('select distinct calendar_id from public.calendar_months where calendar_id between 9800 and 9899 order by 1',
  array[9811::bigint, 9812, 9813], 'moderators see the months of hidden calendars');
select results_eq('select id from public.calendar_event_categories where id between 9800 and 9899 order by id',
  array[9821::bigint, 9822], 'moderators see the categories of hidden calendars');
select results_eq('select id from public.calendar_events where id between 9800 and 9899 order by id',
  array[9831::bigint, 9832, 9834], 'moderators see hidden events, but not private ones nor drafts');

-- The guard: owners ------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');
insert into public.worlds (id, name, gm_id, moderation_hidden_at, moderation_note, review_requested_at) values
  (9804, 'Sneaky world', '00000000-0000-0000-0000-00000000e001', now(), 'note', now());
select results_eq('select moderation_hidden_at, moderation_note, review_requested_at from public.worlds where id = 9804',
  $$ values (null::timestamptz, null::text, null::timestamptz) $$, 'a new world takes the default moderation state');
insert into public.calendars (id, name, world_id, today, review_status, reviewed_at, moderation_hidden_at) values
  (9816, 'Sneaky calendar', 9801, '{"day":1,"month":0,"year":1}', 'approved', now(), now());
select results_eq('select review_status::text, reviewed_at, moderation_hidden_at from public.calendars where id = 9816',
  $$ values ('pending', null::timestamptz, null::timestamptz) $$, 'a new calendar waits for review');
insert into public.calendar_events (id, title, start_date, calendar_id, moderation_note) values
  (9836, 'Sneaky event', '{"day":1,"month":0,"year":1}', 9811, 'note');
select is((select moderation_note from public.calendar_events where id = 9836), null,
  'a new event takes the default moderation state');

select throws_ok($$ update public.worlds set moderation_hidden_at = null where id = 9802 $$,
  '42501', 'moderation_only', 'the owner cannot restore their world');
select throws_ok($$ update public.calendars set review_status = 'approved' where id = 9811 $$,
  '42501', 'moderation_only', 'the owner cannot approve their calendar');
select throws_ok($$ update public.calendar_events set moderation_hidden_at = null where id = 9832 $$,
  '42501', 'moderation_only', 'the owner cannot restore their event');
select throws_ok($$ update public.calendars set review_requested_at = now() where id = 9811 $$,
  '42501', 'moderation_only', 'the owner cannot ask for a review of content that is neither hidden nor rejected');
select throws_ok($$ update public.calendars set review_requested_at = now(), moderation_hidden_at = null where id = 9812 $$,
  '42501', 'moderation_only', 'a review request changes nothing else');

select lives_ok($$ update public.calendars set review_requested_at = now() where id = 9812 $$,
  'the owner can ask for a review of a hidden calendar');
select is((select updated_at from public.calendars where id = 9812), '2026-01-01'::timestamptz,
  'a review request keeps updated_at');
select throws_ok($$ update public.calendars set review_requested_at = clock_timestamp() where id = 9812 $$,
  '42501', 'moderation_only', 'the owner asks for a review once');
select lives_ok($$ update public.calendars set review_requested_at = now() where id = 9815 $$,
  'the owner can ask for a review of a rejected calendar');
select lives_ok($$ update public.worlds set review_requested_at = now() where id = 9802 $$,
  'the owner can ask for a review of a hidden world');
select lives_ok($$ update public.calendar_events set review_requested_at = now() where id = 9832 $$,
  'the owner can ask for a review of a hidden event');

select results_eq($$ with u as (update public.calendars set name = 'Fixed' where id = 9812 returning 1) select count(*)::int from u $$,
  array[1], 'the owner can still edit their hidden calendar');
select isnt((select updated_at from public.calendars where id = 9812), '2026-01-01'::timestamptz,
  'an edit moves updated_at');

-- The guard: other users and moderators ----------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select results_eq($$ with u as (update public.calendars set moderation_hidden_at = now() where id = 9811 returning 1) select count(*)::int from u $$,
  array[0], 'other users cannot hide a calendar');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select results_eq($$ with u as (update public.worlds set moderation_hidden_at = null, moderation_note = null, review_requested_at = null where id = 9802 returning 1) select count(*)::int from u $$,
  array[1], 'moderators can restore a world');
select results_eq($$ with u as (update public.calendars set review_status = 'approved', reviewed_at = now(), reviewed_by = auth.uid() where id = 9811 returning 1) select count(*)::int from u $$,
  array[1], 'moderators can approve a calendar');
select is((select updated_at from public.calendars where id = 9811), '2026-01-01'::timestamptz,
  'an approval keeps updated_at');
select results_eq($$ with u as (update public.calendar_events set moderation_hidden_at = now(), moderation_note = '<p>Spam</p>' where id = 9831 returning 1) select count(*)::int from u $$,
  array[1], 'moderators can hide an event');
select throws_ok($$ update public.calendars set name = 'Moderated' where id = 9811 $$,
  '42501', 'moderators_cannot_edit', 'moderators cannot edit a calendar');
select throws_ok($$ update public.calendar_events set title = 'Moderated' where id = 9834 $$,
  '42501', 'moderators_cannot_edit', 'moderators cannot edit an event');
select results_eq($$ with u as (update public.calendars set moderation_hidden_at = now() where id = 9814 returning 1) select count(*)::int from u $$,
  array[0], 'moderators cannot hide a draft');
select throws_ok($$ update public.calendars set moderation_note = repeat('x', 4001) where id = 9811 $$,
  '23514', null, 'notes are limited to 4000 characters');

select * from finish();
rollback;
