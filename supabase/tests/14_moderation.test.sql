-- Moderation: who moderates, what hidden content hides, the guard on the moderation columns,
-- reports, moderate() and request_review().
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
  ('00000000-0000-0000-0000-00000000e003', 'moderator@test.local'),
  ('00000000-0000-0000-0000-00000000e004', 'reporter@test.local');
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

-- Reports ----------------------------------------------------------------------------------
select pg_temp.as_admin();
insert into public.worlds (id, name, description, gm_id, state) values
  (9841, 'Reported world', 'A world', '00000000-0000-0000-0000-00000000e001', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9851, 'Reported calendar', 9841, '{"day":1,"month":0,"year":1}', 'published'),
  (9852, 'Draft calendar', 9841, '{"day":1,"month":0,"year":1}', 'draft');
insert into public.calendar_events (id, title, description, location, wiki, start_date, calendar_id) values
  (9861, 'Spam event', '<p>Buy now</p>', 'Market', 'https://example.com', '{"day":1,"month":0,"year":1}', 9851),
  (9862, 'Fine event', null, null, null, '{"day":1,"month":0,"year":1}', 9851),
  (9863, 'Another event', null, null, null, '{"day":1,"month":0,"year":1}', 9851),
  (9864, 'Draft event', null, null, null, '{"day":1,"month":0,"year":1}', 9852);

select policies_are('public', 'content_reports', array[
  'Allow users to report content',
  'Allow users to read their reports',
  'Allow moderators to read reports',
  'Allow moderators to update reports',
  'Banned accounts cannot post'
], 'reports have exactly the expected policies');
select policies_are('public', 'moderation_actions', array[
  'Allow moderators to read the history',
  'Allow owners to read the history of their content',
  'Allow moderators to write the history',
  'Allow owners to log their review requests',
  'Banned accounts cannot post'
], 'the history has exactly the expected policies');

select pg_temp.as_anon();
select throws_ok($$ insert into public.content_reports (target, target_id, reason) values ('event', 9861, 'spam') $$,
  '42501', null, 'visitors cannot report');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select lives_ok(
  $$ insert into public.content_reports (target, target_id, reason, status, snapshot) values ('event', 9861, 'spam', 'resolved', '{}') $$,
  'users can report an event they see');
select results_eq(
  $$ select status::text, world_id, calendar_id, event_id, reporter_id, snapshot from public.content_reports where target = 'event' and target_id = 9861 $$,
  $$ values ('open', 9841::bigint, 9851::bigint, 9861::bigint, '00000000-0000-0000-0000-00000000e002'::uuid,
    '{"title": "Spam event", "description": "<p>Buy now</p>", "location": "Market", "wiki": "https://example.com"}'::jsonb) $$,
  'a report is open, points to the event, its calendar and its world, and keeps what the reporter saw');
select throws_ok($$ insert into public.content_reports (target, target_id, reason) values ('event', 9861, 'hateful') $$,
  '23505', null, 'one open report per user and item');
select lives_ok($$ insert into public.content_reports (target, target_id, reason) values ('calendar', 9851, 'copyright') $$,
  'users can report a calendar');
select is((select snapshot from public.content_reports where target = 'calendar' and target_id = 9851),
  '{"name": "Reported calendar", "world": "Reported world"}'::jsonb, 'a calendar report keeps its name and its world''s');
select throws_ok($$ insert into public.content_reports (target, target_id, reason) values ('calendar', 9852, 'spam') $$,
  'P0002', 'report_target_not_found', 'users cannot report what they cannot see');
select throws_ok($$ insert into public.content_reports (target, target_id, reason, details) values ('world', 9841, 'other', '   ') $$,
  '23514', null, '"other" needs details');
select throws_ok($$ insert into public.content_reports (target, target_id, reason, details) values ('world', 9841, 'spam', repeat('x', 1001)) $$,
  '23514', null, 'details are limited to 1000 characters');
select results_eq($$ with u as (update public.content_reports set status = 'dismissed' returning 1) select count(*)::int from u $$,
  array[0], 'reporters cannot close their reports');
select throws_ok($$ update public.content_reports set reason = 'other' $$,
  '42501', null, 'nobody changes what was reported');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');
select throws_ok($$ insert into public.content_reports (target, target_id, reason) values ('event', 9862, 'spam') $$,
  '42501', 'report_own_content', 'owners cannot report their own content');
select is_empty($$ select id from public.content_reports where target_id between 9840 and 9869 $$,
  'owners do not see the reports on their content');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e004');
select is_empty($$ select id from public.content_reports where target_id between 9840 and 9869 $$,
  'users do not see the reports of others');

-- Moderators read reported content even when it is no longer public
select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');
update public.calendar_events set hidden = true where id in (9861, 9863);
select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select results_eq('select id from public.calendar_events where id between 9860 and 9869 order by id',
  array[9861::bigint, 9862], 'moderators see a reported event made private, but not other private events');
select results_eq($$ select count(*)::int from public.content_reports where target_id between 9840 and 9869 $$,
  array[2], 'moderators read every report');

-- moderate() -------------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');
select throws_ok($$ select public.moderate('event', 9862, 'hide', 'Mine') $$,
  '42501', 'moderation_only', 'owners cannot moderate');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select throws_ok($$ select public.moderate('world', 9841, 'approve') $$,
  '22023', 'action_not_allowed', 'only calendars are approved');
select throws_ok($$ select public.moderate('event', 9861, 'request_review') $$,
  '22023', 'action_not_allowed', 'moderators do not request reviews');
select throws_ok($$ select public.moderate('event', 9861, 'hide', '  ') $$,
  '22023', 'note_required', 'hiding needs a note');
select throws_ok($$ select public.moderate('calendar', 9852, 'hide', 'Draft') $$,
  'P0002', 'target_not_found', 'moderators cannot act on drafts nobody reported');

select is((public.moderate('event', 9861, 'hide', '<p>Spam</p>')).action::text, 'hide', 'moderators can hide an event');
select results_eq($$ select moderation_hidden_at is not null, moderation_note from public.calendar_events where id = 9861 $$,
  $$ values (true, '<p>Spam</p>') $$, 'the event is hidden with the note');
select results_eq($$ select status::text, resolved_by from public.content_reports where target = 'event' and target_id = 9861 $$,
  $$ values ('resolved', '00000000-0000-0000-0000-00000000e003'::uuid) $$, 'its reports are resolved');
select results_eq(
  $$ select world_id, calendar_id, event_id, note, actor_id from public.moderation_actions where target = 'event' and target_id = 9861 $$,
  $$ values (9841::bigint, 9851::bigint, 9861::bigint, '<p>Spam</p>', '00000000-0000-0000-0000-00000000e003'::uuid) $$,
  'the history keeps the action');

select lives_ok($$ select public.moderate('calendar', 9851, 'reject', '<p>Not a calendar</p>') $$, 'moderators can reject a calendar');
select results_eq($$ select review_status::text, moderation_note, reviewed_by from public.calendars where id = 9851 $$,
  $$ values ('rejected', '<p>Not a calendar</p>', '00000000-0000-0000-0000-00000000e003'::uuid) $$, 'the calendar is rejected with the note');
select is((select status::text from public.content_reports where target = 'calendar' and target_id = 9851), 'resolved',
  'a decision resolves the reports on the calendar');
select lives_ok($$ select public.moderate('calendar', 9851, 'approve') $$, 'moderators can approve a calendar');
select results_eq($$ select review_status::text, moderation_note from public.calendars where id = 9851 $$,
  $$ values ('approved', null::text) $$, 'an approval clears the rejection note');
select lives_ok($$ select public.moderate('event', 9861, 'restore') $$, 'moderators can restore an event');
select results_eq($$ select moderation_hidden_at, moderation_note from public.calendar_events where id = 9861 $$,
  $$ values (null::timestamptz, null::text) $$, 'a restored event has no note');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e004');
insert into public.content_reports (target, target_id, reason) values ('event', 9862, 'violent');
select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select lives_ok($$ select public.moderate('event', 9862, 'dismiss') $$, 'moderators can dismiss reports');
select results_eq($$ select r.status::text, e.moderation_hidden_at from public.content_reports r join public.calendar_events e on e.id = r.target_id where r.target = 'event' and r.target_id = 9862 $$,
  $$ values ('dismissed', null::timestamptz) $$, 'a dismissal leaves the event as it was');
select is((select updated_at from public.calendar_events where id = 9862), null,
  'a dismissal does not count as an edit');
select public.moderate('event', 9862, 'restore');
select is((select updated_at from public.calendar_events where id = 9862), null,
  'nor does restoring an event that is not hidden');

select pg_temp.as_admin();
insert into public.calendar_events (id, title, start_date, calendar_id) values
  (9865, 'Deleted after its report', '{"day":1,"month":0,"year":1}', 9851);
select pg_temp.as_user('00000000-0000-0000-0000-00000000e004');
insert into public.content_reports (target, target_id, reason) values ('event', 9865, 'spam');
select pg_temp.as_admin();
delete from public.calendar_events where id = 9865;
select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select throws_ok($$ select public.moderate('event', 9865, 'hide', '<p>Gone</p>') $$,
  'P0002', 'target_not_found', 'a deleted item cannot be hidden');
select lives_ok($$ select public.moderate('event', 9865, 'dismiss') $$,
  'the reports on a deleted item can be dismissed');
select results_eq($$ select status::text, event_id from public.content_reports where target = 'event' and target_id = 9865 $$,
  $$ values ('dismissed', null::bigint) $$, 'they are closed');
select throws_ok($$ select public.moderate('event', 9865, 'dismiss') $$,
  'P0002', 'target_not_found', 'a deleted item without open reports is not found');

-- request_review() -------------------------------------------------------------------------
select public.moderate('calendar', 9851, 'hide', '<p>Hidden</p>');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select throws_ok($$ select public.request_review('calendar', 9851) $$,
  'P0002', 'target_not_found', 'only the owner asks for a review');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');
select throws_ok($$ select public.request_review('event', 9862) $$,
  '22023', 'review_not_needed', 'no review for content neither hidden nor rejected');
select is((public.request_review('calendar', 9851)).action::text, 'request_review', 'the owner can ask for a review');
select isnt((select review_requested_at from public.calendars where id = 9851), null, 'the request is on the calendar');
select throws_ok($$ select public.request_review('calendar', 9851) $$,
  '22023', 'review_already_requested', 'the owner asks once');
select results_eq($$ select action::text from public.moderation_actions where target = 'calendar' and target_id = 9851 order by id $$,
  array['reject', 'approve', 'hide', 'request_review'], 'owners read the history of their content');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select is_empty($$ select id from public.moderation_actions where world_id = 9841 $$, 'others do not read it');
select throws_ok($$ insert into public.moderation_actions (action, target, target_id, world_id) values ('request_review', 'world', 9841, 9841) $$,
  '42501', null, 'others cannot write it');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select lives_ok($$ select public.moderate('calendar', 9851, 'restore') $$, 'a moderator answers');
select is((select review_requested_at from public.calendars where id = 9851), null, 'the answer clears the request');

-- The daily limit
select pg_temp.as_admin();
insert into public.content_reports (target, target_id, reason, status, reporter_id)
select 'world', 9841, 'spam', 'resolved', '00000000-0000-0000-0000-00000000e002' from generate_series(1, 8);
select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select throws_ok($$ insert into public.content_reports (target, target_id, reason) values ('world', 9841, 'spam') $$,
  '54000', 'report_limit', 'ten reports a day at most');

-- The moderation field ---------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select is((select public.moderation(c) from public.calendars c where id = 9811), null,
  'other users do not get a calendar''s moderation state');
select is((select public.moderation(e) from public.calendar_events e where id = 9862), null,
  'events without moderation have none');
select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');
select is((select public.moderation(c) ->> 'reviewStatus' from public.calendars c where id = 9811), 'approved',
  'owners get their calendar''s moderation state');
select is((select public.moderation(e) ->> 'note' from public.calendar_events e where id = 9831), '<p>Spam</p>',
  'owners get the note on their hidden event');
select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select isnt((select public.moderation(e) from public.calendar_events e where id = 9831), null,
  'moderators get it too');

-- What the dashboard reads -----------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');
update public.calendar_events set title = 'Renamed' where id = 9862;
select isnt((select updated_at from public.calendar_events where id = 9862), null, 'an event edit sets updated_at');

select pg_temp.as_admin();
update public.calendars set reviewed_at = now() + interval '1 hour' where id = 9851;
select is((select public.edited_since_review(c) from public.calendars c where id = 9851), false,
  'a calendar not edited since its review');
insert into public.calendar_events (title, start_date, calendar_id, created_at) values
  ('Later', '{"day":1,"month":0,"year":1}', 9851, now() + interval '2 hours');
select is((select public.edited_since_review(c) from public.calendars c where id = 9851), true,
  'an event added after the review counts as an edit');
select is((select public.edited_since_review(c) from public.calendars c where id = 9814), false,
  'a calendar never reviewed was not edited since');

update public.calendars set moderation_hidden_at = now() where id = 9814;
select pg_temp.as_user('00000000-0000-0000-0000-00000000e003', 'moderator');
select results_eq('select id from public.calendars where id = 9814', array[9814::bigint],
  'moderators still read a hidden calendar its owner made a draft');

-- Live updates -----------------------------------------------------------------------------
select set_eq(
  $$ select tablename::text from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public'
       and tablename in ('worlds', 'calendars', 'content_reports', 'moderation_actions') $$,
  array['worlds', 'calendars', 'content_reports', 'moderation_actions'],
  'what the dashboard shows is sent in real time');

select * from finish();
rollback;
