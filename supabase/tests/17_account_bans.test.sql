-- Account bans: who may ban and for how long, what a ban hides and refuses, and how it ends.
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
create function pg_temp.visible() returns text language sql as $$
  select format('worlds %s, calendars %s, months %s, moons %s, events %s, categories %s, given to events %s, characters %s, character categories %s, given %s, sections %s, profile %s',
    (select count(*) from public.worlds where id = 97101),
    (select count(*) from public.calendars where id = 97111),
    (select count(*) from public.calendar_months where calendar_id = 97111),
    (select count(*) from public.calendar_moons where calendar_id = 97111),
    (select count(*) from public.calendar_events where calendar_id = 97111),
    (select count(*) from public.calendar_event_categories where calendar_id = 97111),
    (select count(*) from public.calendar_event_categories_links where calendar_event_id = 97151),
    (select count(*) from public.characters where world_id = 97101),
    (select count(*) from public.character_categories where world_id = 97101),
    (select count(*) from public.character_categories_links where character_id = 97161),
    (select count(*) from public.character_sections where character_id = 97161),
    (select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-00000000c001'))
$$;
create function pg_temp.everything() returns text language sql immutable as $$
  select 'worlds 1, calendars 1, months 1, moons 1, events 1, categories 1, given to events 1, characters 1, character categories 1, given 1, sections 1, profile 1'
$$;
create function pg_temp.nothing() returns text language sql immutable as $$
  select 'worlds 0, calendars 0, months 0, moons 0, events 0, categories 0, given to events 0, characters 0, character categories 0, given 0, sections 0, profile 0'
$$;
create function pg_temp.ban(reasons text, days int, note text default null, account text default 'c001')
returns text language sql as $$
  select format('select public.ban_account(%L, %L, %s, %L)',
    '00000000-0000-0000-0000-00000000' || account, reasons, coalesce(days::text, 'null'), note)
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000c001', 'banned@test.local'),
  ('00000000-0000-0000-0000-00000000c002', 'other@test.local'),
  ('00000000-0000-0000-0000-00000000c003', 'moderator@test.local'),
  ('00000000-0000-0000-0000-00000000c004', 'admin@test.local');
update public.user_roles set role = 'moderator' where user_id = '00000000-0000-0000-0000-00000000c003';
update public.user_roles set role = 'admin' where user_id = '00000000-0000-0000-0000-00000000c004';
update public.profiles set name = 'Ashgrove' where user_id = '00000000-0000-0000-0000-00000000c001';
insert into public.worlds (id, name, gm_id, state) values
  (97101, 'Banned world', '00000000-0000-0000-0000-00000000c001', 'published'),
  (97102, 'Other world', '00000000-0000-0000-0000-00000000c002', 'published'),
  (97103, 'World without an owner', null, 'published'),
  (97104, 'World to delete', '00000000-0000-0000-0000-00000000c001', 'draft');
insert into public.calendars (id, name, world_id, today, state) values
  (97111, 'Banned calendar', 97101, '{"day":1,"month":0,"year":1}', 'published'),
  (97112, 'Other calendar', 97102, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_months (id, name, days, position, calendar_id) values (97121, 'Primo', 30, 0, 97111);
insert into public.calendar_moons (id, name, cycle, calendar_id) values (97131, 'Selene', 28, 97111);
insert into public.calendar_event_categories (id, name, calendar_id) values (97141, 'Battles', 97111);
insert into public.calendar_events (id, title, start_date, calendar_id) values
  (97151, 'Public event', '{"day":1,"month":0,"year":1}', 97111);
insert into public.calendar_event_categories_links (calendar_event_id, calendar_event_category_id) values (97151, 97141);
insert into public.characters (id, name, birth, world_id, hidden) values
  (97161, 'Asménys', '{"day":1,"month":0,"year":1}', 97101, false),
  (97162, 'To delete', null, 97104, true);
insert into public.character_categories (id, name, world_id) values (97171, 'Crew', 97101), (97172, 'To delete', 97104);
insert into public.character_categories_links (character_id, character_category_id) values (97161, 97171);
insert into public.character_hidden_dates (character_id, death) values (97161, '{"day":1,"month":0,"year":2}');
insert into public.character_sections (character_id, title) values (97161, 'Story');

-- The table ----------------------------------------------------------------------------------
select policies_are('public', 'account_bans', array[
  'Allow users to see their ban',
  'Allow moderators to read bans',
  'Allow moderators to ban accounts',
  'Allow moderators to change bans',
  'Allow moderators to lift bans'
], 'bans have exactly the expected policies');

-- What a ban covers ---------------------------------------------------------------------------
select is(
  (with writes as (
     select format('%s.%s', schemaname, tablename) as written, command, permissive, with_check
     from pg_policies, unnest(array['INSERT', 'UPDATE']) command
     where schemaname in ('public', 'storage') and cmd in (command, 'ALL')
       and roles && array['authenticated', 'public']::name[]
   ), unchecked as (
     select distinct written, command from writes w
     where permissive = 'PERMISSIVE' and not exists (
       select 1 from writes ban
       where ban.written = w.written and ban.command = w.command
         and ban.permissive = 'RESTRICTIVE' and ban.with_check like '%can_post()%'
     )
   )
   select string_agg(written || ' ' || command, ', ' order by written, command) from unchecked),
  'public.account_bans INSERT, public.account_bans UPDATE, public.account_deletions INSERT, public.users INSERT',
  'a ban is checked on every table people write to, but for bans, closing an account and signing up');
select is_empty(
  $$ select oid::regclass from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity $$,
  'no table is without policies');
select is(
  (select string_agg(id, ', ' order by id) from storage.buckets), 'character-portraits, world-banners',
  'the ban on files names every bucket');
select is(
  (select string_agg(proname::text, ', ' order by proname::text) from pg_proc
   where pronamespace = 'public'::regnamespace and prosecdef and provolatile = 'v'
     and has_function_privilege('authenticated', oid, 'execute')),
  'authorize, handle_new_user',
  'no other function people can call may write without the policies');

-- Who may ban --------------------------------------------------------------------------------
select pg_temp.as_anon();
select throws_ok(pg_temp.ban('{spam}', 7), '42501', null, 'visitors ban nobody');
select throws_ok('select * from public.account_bans', '42501', null, 'visitors do not read bans');
select is(public.can_post(), true, 'the check lets visitors through');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c002');
insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000c001', 'insults');
insert into public.content_reports (target, target_id, reason) values ('world', 97101, 'insults');
select throws_ok(pg_temp.ban('{spam}', 7), '42501', 'moderation_only', 'people ban nobody');
select throws_ok($$ select public.unban_account('00000000-0000-0000-0000-00000000c001') $$,
  '42501', 'moderation_only', 'people lift no ban');
select throws_ok(
  $$ insert into public.account_bans (user_id, reasons) values ('00000000-0000-0000-0000-00000000c001', '{spam}') $$,
  '42501', null, 'nor by writing to the table');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select throws_ok(pg_temp.ban(reasons, days, note, account), code, message, format('refused: %s', case_name))
from (values
  ('a definitive ban by a moderator', '{spam}', null, null, 'c001', '42501', 'admins_only'),
  ('0 days', '{spam}', 0, null, 'c001', '22023', 'duration_not_allowed'),
  ('91 days', '{spam}', 91, null, 'c001', '22023', 'duration_not_allowed'),
  ('no reason', '{}', 7, 'Note', 'c001', '22023', 'reason_required'),
  ('another reason', '{other}', 7, 'Note', 'c001', '22023', 'reason_required'),
  ('another reason among others', '{spam,other}', 7, 'Note', 'c001', '22023', 'reason_required'),
  ('insults without a note', '{insults}', 7, null, 'c001', '22023', 'note_required'),
  ('insults with an empty note', '{insults}', 7, '  ', 'c001', '22023', 'note_required'),
  ('spam and insults without a note', '{spam,insults}', 7, null, 'c001', '22023', 'note_required'),
  ('an unknown account', '{spam}', 7, null, 'c009', 'P0002', 'account_not_found'),
  ('an admin', '{spam}', 7, null, 'c004', '22023', 'staff_account'),
  ('oneself', '{spam}', 7, null, 'c003', '22023', 'own_account')
) refused (case_name, reasons, days, note, account, code, message);
select throws_ok($$ select public.ban_account('00000000-0000-0000-0000-00000000c001', null, 7, 'Note') $$,
  '22023', 'reason_required', 'refused: null reasons');
select throws_ok(
  format('insert into public.account_bans (user_id, reasons, expires_at) values (%L, %L, %s)',
    '00000000-0000-0000-0000-00000000' || account, '{spam}', expires_at),
  '42501', null, format('a moderator does not write %s', case_name))
from (values
  ('a definitive ban', 'c001', 'null'),
  ('a ban of 91 days', 'c001', 'now() + interval ''91 days'''),
  ('a ban on an admin', 'c004', 'now() + interval ''1 day'''),
  ('a ban on themselves', 'c003', 'now() + interval ''1 day''')
) direct (case_name, account, expires_at);
select throws_ok(
  $$ insert into public.moderation_actions (action, target, owner_id, ban_reasons)
     values ('ban', 'account', '00000000-0000-0000-0000-00000000c001', '{spam}') $$,
  '42501', null, 'a moderator does not log a definitive ban');
select throws_ok(
  $$ insert into public.moderation_actions (action, target, owner_id, ban_expires_at)
     values ('ban', 'account', '00000000-0000-0000-0000-00000000c001', now()) $$,
  '23514', null, 'a ban in the history has reasons');
select throws_ok(
  $$ insert into public.moderation_actions (action, target, owner_id, ban_expires_at)
     values ('unban', 'account', '00000000-0000-0000-0000-00000000c001', now()) $$,
  '23514', null, 'only a ban has an end date');
select throws_ok($$ select public.moderate('world', 97101, 'ban', 'Note') $$, null, null, 'a world is not banned');
select throws_ok($$ select public.unban_account('00000000-0000-0000-0000-00000000c001') $$,
  '22023', 'not_banned', 'there is no ban to lift');
select is_empty($$ select user_id from public.account_bans where user_id::text like '%-00000000c00_' $$,
  'nobody is banned by a refusal');

-- A temporary ban ----------------------------------------------------------------------------
select pg_temp.as_anon();
select is(pg_temp.visible(), pg_temp.everything(), 'visitors see the content before the ban');

select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select is(public.owner_banned(c), false, 'the owner is not banned yet') from public.calendars c where id = 97111;
select results_eq(
  $$ select action::text, target::text, owner_id, actor_id, note, ban_reasons::text[], ban_expires_at - now()
     from public.ban_account('00000000-0000-0000-0000-00000000c001', '{transphobia,insults,insults}', 7, ' <p>Why</p> ') $$,
  $$ values ('ban', 'account', '00000000-0000-0000-0000-00000000c001'::uuid, '00000000-0000-0000-0000-00000000c003'::uuid,
    '<p>Why</p>', '{insults,transphobia}'::text[], interval '7 days') $$,
  'a moderator bans for 7 days, each reason once');
select results_eq(
  $$ select reasons::text[], note, expires_at - now() from public.account_bans where user_id = '00000000-0000-0000-0000-00000000c001' $$,
  $$ values ('{insults,transphobia}'::text[], '<p>Why</p>', interval '7 days') $$,
  'the ban holds the same');
select results_eq(
  $$ select target::text, status::text, resolved_by from public.content_reports where owner_id = '00000000-0000-0000-0000-00000000c001' order by id $$,
  $$ values ('account', 'resolved', '00000000-0000-0000-0000-00000000c003'::uuid), ('world', 'open', null) $$,
  'the ban closes the reports on the account, not those on its content');
select is(pg_temp.visible(), pg_temp.everything(), 'moderators still see the content');
select is(public.owner_banned(c), true, 'moderators know the owner is banned') from public.calendars c where id = 97111;
select is(public.owner_banned(c), false, 'and that another is not') from public.calendars c where id = 97112;
select is(public.has_public_profile(u), false, 'and that a banned account has no public profile') from public.users u where id = '00000000-0000-0000-0000-00000000c001';
select results_eq(
  $$ select right(id::text, 4), public.is_staff(u) from public.users u where id::text like '%-00000000c00_' order by id $$,
  $$ values ('c001', false), ('c002', false), ('c003', true), ('c004', true) $$,
  'moderators know who has a role');
select pg_temp.as_admin();
insert into public.role_permissions (role, permission) values ('user', 'content.moderate');
select is(private.is_staff('00000000-0000-0000-0000-00000000c002'), true, 'staff are the roles that may moderate');
delete from public.role_permissions where role = 'user' and permission = 'content.moderate';

select pg_temp.as_anon();
select is(pg_temp.visible(), pg_temp.nothing(), 'visitors see nothing of a banned account');
select is((select count(*)::int from public.worlds where id in (97102, 97103)), 2, 'other worlds stay');
select is(public.owner_banned(c), null, 'visitors are told nothing') from public.calendars c where id = 97112;
select pg_temp.as_user('00000000-0000-0000-0000-00000000c002');
select is(pg_temp.visible(), pg_temp.nothing(), 'nor do other people');
select is_empty('select * from public.account_bans', 'other people do not read the ban');
select is(public.is_staff(u), null, 'nor who has a role') from public.users u where id = auth.uid();
select throws_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000c001', 'insults') $$,
  'P0002', 'report_target_not_found', 'a banned account cannot be reported');
select lives_ok($$ insert into public.worlds (name, gm_id) values ('Still allowed', auth.uid()) $$, 'other people still post');

-- What a banned person can do ------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000c001');
select is(pg_temp.visible(), pg_temp.everything(), 'the owner still sees everything');
select is(public.can_post(), false, 'and knows they cannot post');
select is(public.my_profile() -> 'isPublic', 'false', 'nor show their profile');
select is(public.account_overview() -> 'ban', (
  select jsonb_build_object('reasons', '["insults", "transphobia"]'::jsonb, 'note', '<p>Why</p>', 'expiresAt', expires_at, 'createdAt', created_at)
  from public.account_bans
), 'the overview holds the ban');
select is(public.export_account() -> 'account' -> 'ban' -> 'reasons', '["insults", "transphobia"]', 'the export holds the ban');
select is(public.export_account() -> 'moderationDecisions' -> 0 -> 'banReasons', '["insults", "transphobia"]', 'and the decision');
select throws_ok(statement, '42501', null, format('refused: %s', case_name))
from (values
  ('a world', $$ insert into public.worlds (name, gm_id) values ('New', auth.uid()) $$),
  ('editing a world', $$ update public.worlds set name = 'New' where id = 97101 $$),
  ('a calendar', $$ insert into public.calendars (name, world_id, today) values ('New', 97101, '{"day":1,"month":0,"year":1}') $$),
  ('editing a calendar', $$ update public.calendars set name = 'New' where id = 97111 $$),
  ('a month', $$ insert into public.calendar_months (name, days, position, calendar_id) values ('New', 30, 1, 97111) $$),
  ('editing a month', $$ update public.calendar_months set name = 'New' where id = 97121 $$),
  ('a moon', $$ insert into public.calendar_moons (name, cycle, calendar_id) values ('New', 28, 97111) $$),
  ('editing a moon', $$ update public.calendar_moons set name = 'New' where id = 97131 $$),
  ('a category', $$ insert into public.calendar_event_categories (name, calendar_id) values ('New', 97111) $$),
  ('editing a category', $$ update public.calendar_event_categories set name = 'New' where id = 97141 $$),
  ('an event', $$ insert into public.calendar_events (title, start_date, calendar_id) values ('New', '{"day":1,"month":0,"year":1}', 97111) $$),
  ('editing an event', $$ update public.calendar_events set title = 'New' where id = 97151 $$),
  ('saving an event', $$ select public.save_calendar_event(97111, '{"title":"New","startDate":{"day":1,"month":0,"year":1}}', 97151) $$),
  ('giving an event a category', $$ insert into public.calendar_event_categories_links values (97151, 97141) $$),
  ('a character', $$ insert into public.characters (name, birth, world_id) values ('New', '{"day":1,"month":0,"year":1}', 97101) $$),
  ('editing a character', $$ update public.characters set name = 'New' where id = 97161 $$),
  ('saving a character', $$ select public.save_character('{"name":"New","hidden":false}', 97161) $$),
  ('a character category', $$ insert into public.character_categories (name, world_id) values ('New', 97101) $$),
  ('editing a character category', $$ update public.character_categories set name = 'New' where id = 97171 $$),
  ('saving character categories', $$ select public.update_character_categories(97101, '[{"id":97171,"name":"New"}]') $$),
  ('giving a category', $$ insert into public.character_categories_links values (97162, 97172) $$),
  ('several characters', $$ select public.update_characters(97101, '{97161}', '{"hidden":true}') $$),
  ('a hidden date', $$ insert into public.character_hidden_dates (character_id, birth) values (97162, '{"day":1,"month":0,"year":1}') $$),
  ('editing a hidden date', $$ update public.character_hidden_dates set death = '{"day":1,"month":0,"year":3}' where character_id = 97161 $$),
  ('a section', $$ insert into public.character_sections (character_id, title) values (97161, 'New') $$),
  ('editing a section', $$ update public.character_sections set title = 'New' where character_id = 97161 $$),
  ('a report', $$ insert into public.content_reports (target, target_id, reason) values ('world', 97102, 'spam') $$),
  ('a line in the history', $$ insert into public.moderation_actions (action, target, target_id, world_id, owner_id)
    values ('request_review', 'world', 97101, 97101, auth.uid()) $$),
  ('a public name', $$ update public.profiles set name = 'New' where user_id = auth.uid() $$),
  ('a banner', $$ insert into storage.objects (bucket_id, name) values ('world-banners', '97101/a.webp') $$),
  ('a portrait', $$ insert into storage.objects (bucket_id, name) values ('character-portraits', '97161/00000000-0000-4000-8000-00000000000a.webp') $$)
) refused (case_name, statement);
select is_empty($$ update public.account_bans set expires_at = now() returning user_id $$, 'a person does not shorten their ban');
select is_empty($$ delete from public.account_bans returning user_id $$, 'nor lifts it');
select isnt_empty($$ delete from public.characters where id = 97162 returning id $$, 'they delete a character');
select isnt_empty($$ delete from public.character_categories where id = 97172 returning id $$, 'they delete a character category');
select isnt_empty($$ delete from public.worlds where id = 97104 returning id $$, 'they delete a world');
select isnt_empty($$ delete from public.calendar_events where id = 97151 returning id $$, 'they delete an event');
select lives_ok('insert into public.account_deletions default values', 'they close their account');
select isnt_empty('delete from public.account_deletions returning user_id', 'and restore it');
select pg_temp.as_admin();
insert into public.calendar_events (id, title, start_date, calendar_id) values
  (97151, 'Public event', '{"day":1,"month":0,"year":1}', 97111);
insert into public.calendar_event_categories_links (calendar_event_id, calendar_event_category_id) values (97151, 97141);

-- Changing and lifting a temporary ban ---------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select lives_ok(pg_temp.ban('{spam}', 90), 'a moderator changes the ban, spam alone needs no note');
select results_eq(
  $$ select reasons::text[], note, expires_at - now() from public.account_bans where user_id = '00000000-0000-0000-0000-00000000c001' $$,
  $$ values ('{spam}'::text[], null, interval '90 days') $$, 'the new ban replaces the first');
select throws_ok('update public.account_bans set expires_at = null', '42501', null, 'a moderator does not make it definitive');
select pg_temp.as_admin();
update public.account_bans set created_at = now() - interval '80 days', expires_at = now() + interval '10 days'
where user_id = '00000000-0000-0000-0000-00000000c001';
select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select is(b.ban_expires_at - now(), interval '10 days', 'correcting a ban keeps its end in the history')
from public.ban_account('00000000-0000-0000-0000-00000000c001', '{insults}', 90, 'Corrected') b;
select results_eq(
  $$ select reasons::text[], note, now() - created_at, expires_at - now() from public.account_bans where user_id = '00000000-0000-0000-0000-00000000c001' $$,
  $$ values ('{insults}'::text[], 'Corrected', interval '80 days', interval '10 days') $$,
  'and its dates, with the new reasons and note');
select lives_ok(pg_temp.ban('{spam}', 30), 'a moderator changes the duration');
select results_eq(
  $$ select created_at, expires_at - now() from public.account_bans where user_id = '00000000-0000-0000-0000-00000000c001' $$,
  $$ values (now(), interval '30 days') $$, 'another duration counts from now');
select is((public.unban_account('00000000-0000-0000-0000-00000000c001')).action::text, 'unban', 'a moderator lifts the ban');
select pg_temp.as_anon();
select is(pg_temp.visible(), pg_temp.everything(), 'the content is back');
select pg_temp.as_user('00000000-0000-0000-0000-00000000c001');
select lives_ok($$ update public.worlds set description = 'Back' where id = 97101 $$, 'and its owner posts again');
select is(public.account_overview() -> 'ban', 'null'::jsonb, 'the overview has no ban any more');

-- A definitive ban -----------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000c004', 'admin');
select lives_ok(pg_temp.ban('{insults}', null, 'Again'), 'an admin bans for good');
select pg_temp.as_admin();
update public.account_bans set created_at = now() - interval '5 days' where user_id = '00000000-0000-0000-0000-00000000c001';
select pg_temp.as_user('00000000-0000-0000-0000-00000000c004', 'admin');
select lives_ok(pg_temp.ban('{insults}', null, 'Corrected'), 'an admin corrects a definitive ban');
select results_eq(
  $$ select now() - created_at, expires_at from public.account_bans where user_id = '00000000-0000-0000-0000-00000000c001' $$,
  $$ values (interval '5 days', null::timestamptz) $$, 'which keeps its date');
select pg_temp.as_anon();
select is(pg_temp.visible(), pg_temp.nothing(), 'a definitive ban hides everything too');
select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select throws_ok(pg_temp.ban('{spam}', 1), '42501', 'admins_only', 'a moderator does not change a definitive ban');
select throws_ok($$ select public.unban_account('00000000-0000-0000-0000-00000000c001') $$,
  '42501', 'admins_only', 'nor lifts it');
select is_empty($$ update public.account_bans set expires_at = now() returning user_id $$, 'nor by updating the table');
select is_empty($$ delete from public.account_bans returning user_id $$, 'nor by deleting from it');
select pg_temp.as_user('00000000-0000-0000-0000-00000000c004', 'admin');
select is((public.unban_account('00000000-0000-0000-0000-00000000c001')).action::text, 'unban', 'an admin lifts it');
select results_eq(
  $$ select action::text, ban_reasons::text[], ban_expires_at - now(), note from public.moderation_actions
     where owner_id = '00000000-0000-0000-0000-00000000c001' order by id $$,
  $$ values
    ('ban', '{insults,transphobia}'::text[], interval '7 days', '<p>Why</p>'),
    ('ban', '{spam}', interval '90 days', null),
    ('ban', '{insults}', interval '10 days', 'Corrected'),
    ('ban', '{spam}', interval '30 days', null),
    ('unban', null, null, null),
    ('ban', '{insults}', null, 'Again'),
    ('ban', '{insults}', null, 'Corrected'),
    ('unban', null, null, null) $$,
  'the history holds each decision, its reasons and its end');

-- The end of a ban -----------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select lives_ok(pg_temp.ban('{spam}', 1), 'a ban for a day');
select pg_temp.as_admin();
update public.account_bans set expires_at = now() where user_id = '00000000-0000-0000-0000-00000000c001';
select pg_temp.as_anon();
select is(pg_temp.visible(), pg_temp.everything(), 'an ended ban hides nothing');
select pg_temp.as_user('00000000-0000-0000-0000-00000000c001');
select is(public.can_post(), true, 'and refuses nothing');
select lives_ok($$ insert into public.worlds (name, gm_id) values ('After', auth.uid()) $$, 'its owner posts again');
select is(public.account_overview() -> 'ban', 'null'::jsonb, 'the overview leaves out an ended ban');
select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select is(public.owner_banned(c), false, 'the owner is no longer banned') from public.calendars c where id = 97111;
select throws_ok($$ select public.unban_account('00000000-0000-0000-0000-00000000c001') $$,
  '22023', 'not_banned', 'an ended ban is not lifted');
select pg_temp.as_admin();
update public.account_bans set created_at = now() - interval '7 days', expires_at = now() where user_id = '00000000-0000-0000-0000-00000000c001';
select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select lives_ok(pg_temp.ban('{spam}', 7), 'an ended ban can be followed by another');
select is(expires_at - now(), interval '7 days', 'which starts from now, even for as long')
from public.account_bans where user_id = '00000000-0000-0000-0000-00000000c001';

-- A banned person who gets a role ----------------------------------------------------------------
select pg_temp.as_admin();
update public.user_roles set role = 'moderator' where user_id = '00000000-0000-0000-0000-00000000c001';
select pg_temp.as_user('00000000-0000-0000-0000-00000000c001', 'moderator');
select throws_ok($$ select public.unban_account(auth.uid()) $$, '22023', 'own_account', 'nobody lifts their own ban');
select is_empty($$ delete from public.account_bans where user_id = auth.uid() returning user_id $$, 'nor by deleting it');
select is_empty($$ update public.account_bans set expires_at = now() where user_id = auth.uid() returning user_id $$, 'nor by updating it');
select throws_ok(pg_temp.ban('{spam}', 1, null, 'c002'), '42501', null, 'a banned moderator bans nobody');
select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select lives_ok($$ select public.unban_account('00000000-0000-0000-0000-00000000c001') $$, 'another moderator lifts it');
select pg_temp.as_admin();
update public.user_roles set role = 'user' where user_id = '00000000-0000-0000-0000-00000000c001';

-- Erasure ----------------------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000c003', 'moderator');
select lives_ok(pg_temp.ban('{spam}', 7), 'a last ban');
select pg_temp.as_admin();
insert into public.account_deletions (user_id, due_at) values ('00000000-0000-0000-0000-00000000c001', now());
select public.purge_closed_accounts();
select is_empty(
  $$ select user_id from public.account_bans where user_id = '00000000-0000-0000-0000-00000000c001'
     union all select owner_id from public.moderation_actions where owner_id = '00000000-0000-0000-0000-00000000c001' $$,
  'erasing the account removes the ban and its history');

select * from finish();
rollback;
