-- Accounts: closing and restoring, what a closed account hides, the export, the erasure of due
-- accounts and of orphaned banner files.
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
  select format('worlds %s, calendars %s, months %s, moons %s, events %s, categories %s, characters %s',
    (select coalesce(string_agg(id::text, ' ' order by id), '-') from public.worlds where id between 9900 and 9909),
    (select coalesce(string_agg(id::text, ' ' order by id), '-') from public.calendars where id between 9910 and 9919),
    (select count(*) from public.calendar_months where calendar_id = 9911),
    (select count(*) from public.calendar_moons where calendar_id = 9911),
    (select count(*) from public.calendar_events where calendar_id = 9911),
    (select count(*) from public.calendar_event_categories where calendar_id = 9911),
    (select count(*) from public.characters where world_id = 9901))
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000f001', 'leaver@test.local'),
  ('00000000-0000-0000-0000-00000000f002', 'other@test.local'),
  ('00000000-0000-0000-0000-00000000f003', 'moderator@test.local');
insert into public.worlds (id, name, gm_id, state, banner_path) values
  (9901, 'Leaver world', '00000000-0000-0000-0000-00000000f001', 'published', '9901/a.webp'),
  (9902, 'Leaver draft world', '00000000-0000-0000-0000-00000000f001', 'draft', null),
  (9903, 'Other world', '00000000-0000-0000-0000-00000000f002', 'published', null),
  (9904, 'World without an owner', null, 'published', null);
insert into public.calendars (id, name, world_id, today, state, updated_at) values
  (9911, 'Leaver calendar', 9901, '{"day":1,"month":0,"year":1}', 'published', '2026-01-01'),
  (9912, 'Leaver second calendar', 9901, '{"day":1,"month":0,"year":1}', 'published', '2026-01-01'),
  (9913, 'Leaver draft calendar', 9902, '{"day":1,"month":0,"year":1}', 'draft', '2026-01-01'),
  (9914, 'Other calendar', 9903, '{"day":1,"month":0,"year":1}', 'published', '2026-01-01');
insert into public.calendar_months (name, days, position, calendar_id) values ('Primo', 30, 0, 9911);
insert into public.calendar_moons (name, cycle, calendar_id) values ('Selene', 28, 9911);
insert into public.calendar_event_categories (id, name, calendar_id) values (9921, 'Battles', 9911);
insert into public.calendar_events (id, title, start_date, calendar_id, category, hidden) values
  (9931, 'Public event', '{"day":1,"month":0,"year":1}', 9911, 9921, false),
  (9932, 'Private event', '{"day":2,"month":0,"year":1}', 9911, null, true),
  (9933, 'Event of someone else', '{"day":2,"month":0,"year":1}', 9914, null, false);
insert into public.characters (id, name, birth, world_id, hidden, portrait_path) values
  (9941, 'Asménys', '{"day":1,"month":0,"year":1}', 9901, false, '9941/00000000-0000-4000-8000-00000000000a.webp');
insert into public.character_categories (id, name, hidden, world_id) values (9942, 'Kings', false, 9901), (9943, 'Smiths', false, 9901);
insert into public.character_categories_links (character_id, character_category_id) values (9941, 9942), (9941, 9943);
insert into public.character_hidden_dates (character_id, death) values (9941, '{"day":2,"month":0,"year":3}');
insert into public.character_sections (character_id, title, position, hidden) values
  (9941, 'Secrets', 1, true), (9941, 'Story', 0, false);

-- The table ----------------------------------------------------------------------------------
select policies_are('public', 'account_deletions', array[
  'Allow users to see their account deletion',
  'Allow users to close their account',
  'Allow users to restore their account'
], 'account deletions have exactly the expected policies');
select hasnt_function('public', 'create_user', 'nobody can create an account from an e-mail address');
select fk_ok('public', 'users', 'id', 'auth', 'users', 'id');

select pg_temp.as_anon();
select throws_ok('select * from public.account_deletions', '42501', null, 'visitors do not read closed accounts');
select throws_ok('insert into public.account_deletions default values', '42501', null, 'visitors close no account');
select is(public.is_account_closing(null), false, 'no owner, no closed account');

-- Reports and decisions keep whose content it was ----------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000f002');
insert into public.content_reports (target, target_id, reason, owner_id)
  values ('calendar', 9911, 'spam', '00000000-0000-0000-0000-00000000f003');
select pg_temp.as_admin();
select is((select owner_id from public.content_reports where target_id = 9911),
  '00000000-0000-0000-0000-00000000f001'::uuid, 'a report holds the owner of the content, whatever was sent');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f001');
insert into public.content_reports (target, target_id, reason, details) values ('calendar', 9914, 'other', 'Open report');
insert into public.content_reports (target, target_id, reason) values ('world', 9903, 'spam');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f003', 'moderator');
select public.moderate('world', 9903, 'dismiss');
select public.moderate('calendar', 9912, 'hide', '<p>Decision note</p>');
select pg_temp.as_admin();
select is((select owner_id from public.moderation_actions where target = 'calendar' and target_id = 9912),
  '00000000-0000-0000-0000-00000000f001'::uuid, 'a decision holds the owner of the content');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f001');
select is((public.request_review('calendar', 9912)).owner_id, '00000000-0000-0000-0000-00000000f001'::uuid,
  'a review request holds the owner of the content');
select throws_ok(
  $$ insert into public.moderation_actions (action, target, target_id, world_id, owner_id)
     values ('request_review', 'world', 9901, 9901, '00000000-0000-0000-0000-00000000f002') $$,
  '42501', null, 'owners cannot log a request in someone else''s name');

-- Before closing -----------------------------------------------------------------------------
select is(public.account_overview(), jsonb_build_object(
  'worlds', 2, 'calendars', 3, 'events', 2, 'characters', 1, 'banners', 1, 'portraits', 1,
  'deletionDays', public.account_deletion_days(), 'deletion', null, 'ban', null,
  'profile', jsonb_build_object('name', null, 'nameRemoved', false, 'isPublic', true)
), 'the overview counts the person''s content, drafts and private events included');
select pg_temp.as_anon();
select is(pg_temp.visible(),
  'worlds 9901 9903 9904, calendars 9911 9914, months 1, moons 1, events 1, categories 1, characters 1',
  'visitors see the published content');

-- Closing ------------------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000f001');
select throws_ok(
  $$ insert into public.account_deletions (user_id) values ('00000000-0000-0000-0000-00000000f002') $$,
  '42501', null, 'nobody closes someone else''s account');
select throws_ok(
  $$ insert into public.account_deletions (user_id, due_at) values ('00000000-0000-0000-0000-00000000f001', now()) $$,
  '42501', null, 'nobody chooses their own date');
select lives_ok('insert into public.account_deletions default values', 'a person closes their account');
select throws_ok('insert into public.account_deletions default values', '23505', null, 'an account closes once');
select throws_ok('update public.account_deletions set due_at = now()', '42501', null, 'nobody moves the date');
select results_eq(
  'select user_id, due_at - requested_at from public.account_deletions',
  $$ values ('00000000-0000-0000-0000-00000000f001'::uuid, make_interval(days => public.account_deletion_days())) $$,
  'the account is erased after account_deletion_days() days');
select is(public.account_overview() -> 'deletion' ->> 'dueAt' is not null, true, 'the overview holds the date');
select is(pg_temp.visible(),
  'worlds 9901 9902 9903 9904, calendars 9911 9912 9913 9914, months 1, moons 1, events 2, categories 1, characters 1',
  'the owner still sees all their content');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f002');
select is_empty('select * from public.account_deletions', 'others do not read who closed their account');
select results_eq(
  $$ with d as (delete from public.account_deletions where user_id = '00000000-0000-0000-0000-00000000f001' returning 1) select count(*)::int from d $$,
  array[0], 'others cannot restore the account');
select is(pg_temp.visible(),
  'worlds 9903 9904, calendars 9914, months 0, moons 0, events 0, categories 0, characters 0',
  'other users see nothing of a closed account');
select pg_temp.as_anon();
select is(pg_temp.visible(),
  'worlds 9903 9904, calendars 9914, months 0, moons 0, events 0, categories 0, characters 0',
  'visitors see nothing of a closed account; other worlds stay, with or without an owner');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f003', 'moderator');
select results_eq('select id from public.worlds where id between 9900 and 9909 order by id',
  array[9903::bigint, 9904], 'moderators do not see the worlds of a closed account');
select results_eq('select id from public.calendars where id between 9910 and 9919 order by id',
  array[9911::bigint, 9912, 9914], 'moderators see its reported or moderated calendars only');
select is((public.moderate('calendar', 9911, 'hide', '<p>Late decision</p>')).owner_id,
  '00000000-0000-0000-0000-00000000f001'::uuid, 'a decision on a closed account still holds its owner');

-- Restoring ----------------------------------------------------------------------------------
select pg_temp.as_admin();
update public.calendars set moderation_hidden_at = null where id = 9911;
select pg_temp.as_user('00000000-0000-0000-0000-00000000f001');
delete from public.account_deletions;
select is(public.account_overview() -> 'deletion', 'null'::jsonb, 'a person restores their account');
select pg_temp.as_anon();
select is(pg_temp.visible(),
  'worlds 9901 9903 9904, calendars 9911 9914, months 1, moons 1, events 1, categories 1, characters 1',
  'restoring brings the published content back');

-- The export ---------------------------------------------------------------------------------
select pg_temp.as_admin();
insert into auth.audit_log_entries (id, ip_address, created_at, payload) values
  (gen_random_uuid(), '192.0.2.1', now(), '{"action":"login","actor_id":"00000000-0000-0000-0000-00000000f001","actor_username":"leaver@test.local"}'),
  (gen_random_uuid(), '', now(), '{"action":"user_modified","actor_id":"00000000-0000-0000-0000-000000000000","traits":{"user_id":"00000000-0000-0000-0000-00000000f001","user_email":"leaver@test.local"}}'),
  (gen_random_uuid(), '192.0.2.2', now(), '{"action":"login","actor_id":"00000000-0000-0000-0000-00000000f002","actor_username":"other@test.local"}');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f001');
create temporary table exported on commit drop as select public.export_account() as data;
select is(data -> 'account' ->> 'email', 'leaver@test.local', 'the export holds the account') from exported;
select is(jsonb_path_query_array(data, '$.worlds[*].name'),
  '["Leaver world", "Leaver draft world"]', 'the export holds draft worlds') from exported;
select is(jsonb_path_query_array(data, '$.worlds[*].calendars[*].name'),
  '["Leaver calendar", "Leaver second calendar", "Leaver draft calendar"]', 'the export holds every calendar') from exported;
select is(jsonb_path_query_array(data, '$.worlds[*].calendars[*].events[*].title'),
  '["Public event", "Private event"]', 'the export holds private events') from exported;
select is(jsonb_path_query_array(data, '$.worlds[*].calendars[*].moons[*].name')
    || jsonb_path_query_array(data, '$.worlds[*].calendars[*].months[*].name')
    || jsonb_path_query_array(data, '$.worlds[*].calendars[*].categories[*].name')
    || jsonb_path_query_array(data, '$.worlds[*].characters[*].name'),
  '["Selene", "Primo", "Battles", "Asménys"]', 'the export holds moons, months, categories and characters') from exported;
select is(data #> '{worlds,0,characters,0,hiddenDates}', '{"birth": null, "death": {"day": 2, "month": 0, "year": 3}}',
  'the export holds hidden dates') from exported;
select is(jsonb_path_query_array(data, '$.worlds[*].characters[*].sections[*].title'), '["Story", "Secrets"]',
  'and private sections, in order') from exported;
select is(jsonb_path_query_array(data, '$.signInHistory[*].ip'), '["192.0.2.1"]',
  'the export holds the person''s own sign-ins') from exported;
select is(jsonb_path_query_first(data, '$.worlds[*].characters[*] ? (@.id == 9941)') -> 'categories', '[9942, 9943]',
  'the export holds the categories of a character') from exported;
select is(jsonb_array_length(data -> 'reportsSent'), 2, 'the export holds the reports the person sent') from exported;
select is(jsonb_path_query_array(data, '$.moderationDecisions[*].action'), '["hide", "request_review", "hide"]',
  'the export holds the decisions on the person''s content') from exported;
select unalike(data::text, '%other@test.local%', 'the export holds nobody else''s e-mail') from exported;
select unalike(data::text, '%Event of someone else%', 'the export holds nobody else''s content') from exported;
select unalike(data::text, '%reviewed_by%', 'the export does not name the moderator who reviewed') from exported;
select unalike(data::text, '%f003%', 'the export names no moderator') from exported;
select unalike(data::text, '%f002%', 'the export names no reporter') from exported;

select pg_temp.as_anon();
select throws_ok('select public.export_account()', '42501', null, 'visitors export nothing');
select throws_ok('select public.account_overview()', '42501', null, 'visitors have no overview');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f001', 'admin');
select throws_ok('select public.purge_closed_accounts()', '42501', null, 'nobody signed in runs the erasure');
select throws_ok('select public.purge_orphaned_banners()', '42501', null, 'nobody signed in deletes banner files');
select throws_ok('select public.purge_orphaned_portraits()', '42501', null, 'nor portrait files');

-- The erasure --------------------------------------------------------------------------------
select pg_temp.as_admin();
update public.calendars set review_status = 'approved', reviewed_at = now(),
  reviewed_by = '00000000-0000-0000-0000-00000000f001' where id = 9914;
insert into public.moderation_actions (action, target, target_id, world_id, calendar_id, actor_id, owner_id)
  values ('approve', 'calendar', 9914, 9903, 9914, '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000f002');
create temporary table before_purge on commit drop as select updated_at from public.calendars where id = 9914;

insert into public.account_deletions (user_id) values ('00000000-0000-0000-0000-00000000f001');
select public.purge_closed_accounts();
select isnt_empty($$ select id from auth.users where id = '00000000-0000-0000-0000-00000000f001' $$,
  'an account is not erased before its date');

update public.account_deletions set due_at = now() where user_id = '00000000-0000-0000-0000-00000000f001';
select cmp_ok(public.purge_closed_accounts(), '>=', 1, 'a due account is erased');
select is_empty($$ select id from auth.users where id = '00000000-0000-0000-0000-00000000f001' $$, 'the sign-in is gone');
select is_empty($$ select id from public.users where id = '00000000-0000-0000-0000-00000000f001' $$, 'the profile is gone');
select is_empty($$ select user_id from public.account_deletions where user_id = '00000000-0000-0000-0000-00000000f001' $$,
  'the request is gone');
select is_empty($$ select id from auth.audit_log_entries where payload::text like '%leaver@test.local%' $$,
  'no log entry holds the e-mail');
select is(pg_temp.visible(),
  'worlds 9903 9904, calendars 9914, months 0, moons 0, events 0, categories 0, characters 0',
  'the content is gone, everyone else''s stays');
select results_eq(
  $$ select target_id, status::text, reporter_id from public.content_reports where target_id between 9900 and 9999 $$,
  $$ values (9914::bigint, 'open', null::uuid) $$,
  'only the open report the person sent stays, without their name');
select results_eq(
  $$ select target_id, action::text, actor_id from public.moderation_actions where target_id between 9900 and 9999 order by id $$,
  $$ values (9903::bigint, 'dismiss', '00000000-0000-0000-0000-00000000f003'::uuid), (9914, 'approve', null) $$,
  'decisions on the person''s content are gone, those they took stay without their name');
select results_eq(
  'select reviewed_by, review_status::text, updated_at from public.calendars where id = 9914',
  $$ select null::uuid, 'approved', updated_at from before_purge $$,
  'a calendar the person reviewed stays approved and is not marked as edited');

-- Banner files -------------------------------------------------------------------------------
update public.worlds set banner_path = '9903/00000000-0000-4000-8000-00000000000b.webp' where id = 9903;
insert into storage.objects (bucket_id, name, created_at) values
  ('world-banners', '9901/00000000-0000-4000-8000-00000000000a.webp', now() - interval '3 days'),
  ('world-banners', '9901/a.webp?x=1', now() - interval '5 days'),
  ('world-banners', '9903/00000000-0000-4000-8000-00000000000b.webp', now() - interval '3 days'),
  ('world-banners', '9903/00000000-0000-4000-8000-00000000000c.webp', now() - interval '2 days'),
  ('world-banners', '9903/00000000-0000-4000-8000-00000000000d.webp', now());
delete from vault.secrets where name in ('project_url', 'secret_key');
select throws_like('select public.purge_orphaned_banners()', '%project_url and secret_key are needed%',
  'the banner job says which secrets are missing');
select vault.create_secret('http://banners.test', 'project_url');
select vault.create_secret('test-key', 'secret_key');
select public.purge_orphaned_banners();
select results_eq(
  $$ select method::text, url, headers ->> 'apikey' from net.http_request_queue where url like 'http://banners.test/%/99%' order by url $$,
  $$ values ('DELETE', 'http://banners.test/storage/v1/object/world-banners/9901/00000000-0000-4000-8000-00000000000a.webp', 'test-key'),
    ('DELETE', 'http://banners.test/storage/v1/object/world-banners/9903/00000000-0000-4000-8000-00000000000c.webp', 'test-key') $$,
  'only files whose world is gone, or left unused for a day, are sent for deletion');

select results_eq(
  $$ select jobname::text, schedule::text, active from cron.job where jobname like 'purge-%' order by jobname $$,
  $$ values ('purge-closed-accounts', '0 * * * *', true), ('purge-orphaned-banners', '10 * * * *', true),
    ('purge-orphaned-portraits', '20 * * * *', true) $$,
  'the jobs run every hour');

select * from finish();
rollback;
