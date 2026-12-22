-- Public profiles, reports on accounts and the moderators' decisions about them.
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
create function pg_temp.names() returns text language sql as $$
  select coalesce(string_agg(right(user_id::text, 4) || ' ' || coalesce(name, '-'), ', ' order by user_id), 'none')
  from public.profiles where user_id::text like '00000000-0000-0000-0000-00000000a00%'
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a001', 'author@test.local'),
  ('00000000-0000-0000-0000-00000000a002', 'other@test.local'),
  ('00000000-0000-0000-0000-00000000a003', 'moderator@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9951, 'Author world', '00000000-0000-0000-0000-00000000a001', 'published'),
  (9952, 'World without an owner', null, 'published');

-- The table ----------------------------------------------------------------------------------
select policies_are('public', 'profiles', array[
  'Allow public access to profiles',
  'Allow users to see their profile',
  'Allow moderators to read profiles',
  'Allow users to change their name',
  'Allow moderators to remove names',
  'Banned accounts cannot post'
], 'profiles have exactly the expected policies');
select is(pg_temp.names(), 'a001 -, a002 -, a003 -', 'a new account gets a profile without a name');
select is((select count(*) from public.users), (select count(*) from public.profiles), 'every account has a profile');

-- One's own name -----------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');
select is(public.my_profile(), '{"name": null, "nameRemoved": false, "isPublic": true}', 'a person reads their profile');
update public.profiles set name = 'Tarn Hollow' where user_id = '00000000-0000-0000-0000-00000000a001';
select is(public.my_profile(), '{"name": "Tarn Hollow", "nameRemoved": false, "isPublic": true}', 'a person chooses their name');
select throws_ok(
  format('update public.profiles set name = %L where user_id = auth.uid()', refused),
  '23514', null, format('%L is not a name', refused)
) from unnest(array['a', repeat('a', 41), 'tarn@test.local', ' Tarn', 'Tarn ', '']) refused;
select lives_ok(
  format('update public.profiles set name = %L where user_id = auth.uid()', accepted),
  format('%s characters are a name', char_length(accepted))
) from unnest(array['ab', repeat('🐉', 40), 'Tarn Hollow']) accepted;

update public.profiles set name = 'Stolen' where user_id = '00000000-0000-0000-0000-00000000a002';
select throws_ok('update public.profiles set name_removed_at = null', '42501', null, 'nobody changes when a name was removed');
select throws_ok('select name_removed_at from public.profiles', '42501', null, 'nobody reads when a name was removed');
select throws_ok('update public.profiles set user_id = auth.uid()', '42501', null, 'nobody moves a profile');
select throws_ok($$ insert into public.profiles (user_id) values ('00000000-0000-0000-0000-00000000a001') $$,
  '42501', null, 'nobody adds a profile');
select throws_ok('delete from public.profiles', '42501', null, 'nobody deletes a profile');

-- What others see ----------------------------------------------------------------------------
select pg_temp.as_anon();
select is(pg_temp.names(), 'a001 Tarn Hollow', 'visitors read the names, not the profiles without a name or a world');
select results_eq('select id, public.author_name(w) from public.worlds w where id in (9951, 9952) order by id',
  $$ values (9951::bigint, 'Tarn Hollow'), (9952, null) $$, 'a world names its author, when it has one');
select throws_ok($$ update public.profiles set name = 'Visitor' $$, '42501', null, 'visitors rename nobody');
select throws_ok('select public.my_profile()', '42501', null, 'visitors have no profile');

-- Without a name -----------------------------------------------------------------------------
select pg_temp.as_admin();
insert into public.worlds (id, name, gm_id, state) values (9953, 'Other world', '00000000-0000-0000-0000-00000000a002', 'draft');
select pg_temp.as_anon();
select is(pg_temp.names(), 'a001 Tarn Hollow', 'a draft world shows no profile');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select is(public.my_profile() -> 'isPublic', 'false', 'a person knows their draft world shows no profile');
select pg_temp.as_admin();
update public.worlds set state = 'published' where id = 9953;
select pg_temp.as_anon();
select is(pg_temp.names(), 'a001 Tarn Hollow, a002 -', 'a published world shows the profile of its author');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select is(public.my_profile() -> 'isPublic', 'true', 'a person knows their published world shows it');
select pg_temp.as_admin();
update public.worlds set moderation_hidden_at = now(), moderation_note = 'Note' where id = 9953;
select pg_temp.as_anon();
select is(pg_temp.names(), 'a001 Tarn Hollow', 'a world hidden by a moderator shows no profile');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select is(pg_temp.names(), 'a001 Tarn Hollow, a002 -', 'a person still reads their own profile');
select is(public.my_profile() -> 'isPublic', 'false', 'a person knows a hidden world does not show it');
select pg_temp.as_admin();
delete from public.worlds where id = 9953;
update public.profiles set name = 'Other' where user_id = '00000000-0000-0000-0000-00000000a002';
select pg_temp.as_anon();
select is(pg_temp.names(), 'a001 Tarn Hollow, a002 Other', 'a name shows the profile');
select pg_temp.as_admin();
update public.profiles set name = null where user_id = '00000000-0000-0000-0000-00000000a002';
select pg_temp.as_anon();
select is(pg_temp.names(), 'a001 Tarn Hollow', 'a removed name hides the profile again');

-- Reports on an account ----------------------------------------------------------------------
select throws_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a001', 'insults') $$,
  '42501', null, 'visitors report nobody');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select lives_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a001', 'transphobia') $$,
  'a person reports an account');
select results_eq(
  $$ select target_id, owner_id, reason::text, status::text, snapshot from public.content_reports where target = 'account' $$,
  $$ values (null::bigint, '00000000-0000-0000-0000-00000000a001'::uuid, 'transphobia', 'open', '{"name": "Tarn Hollow"}'::jsonb) $$,
  'the report holds the account and its name at that time');
select throws_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a001', 'insults') $$,
  '23505', null, 'one open report on an account per person');
select throws_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a002', 'spam') $$,
  '42501', 'report_own_content', 'nobody reports themselves');
select throws_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a009', 'spam') $$,
  'P0002', 'report_target_not_found', 'an unknown account cannot be reported');
select throws_ok(
  $$ insert into public.content_reports (target, reason) values ('account', 'spam') $$,
  'P0002', 'report_target_not_found', 'a report on an account needs the account');
select throws_ok(
  $$ insert into public.content_reports (target, target_id, owner_id, reason) values ('account', 9951, '00000000-0000-0000-0000-00000000a001', 'spam') $$,
  '23514', null, 'a report on an account holds no content');
select throws_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a001', 'other') $$,
  '23514', null, 'another reason needs details');

select throws_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a003', 'spam') $$,
  'P0002', 'report_target_not_found', 'an account without a name or a world cannot be reported');

insert into public.content_reports (target, target_id, owner_id, reason)
  values ('world', 9951, '00000000-0000-0000-0000-00000000a003', 'racism');
select is((select owner_id from public.content_reports where target = 'world' and target_id = 9951),
  '00000000-0000-0000-0000-00000000a001'::uuid, 'a report on a world still holds its real owner');

-- Decisions ----------------------------------------------------------------------------------
select throws_ok($$ select public.moderate_account('00000000-0000-0000-0000-00000000a001', 'dismiss') $$,
  '42501', 'moderation_only', 'only moderators decide');
select pg_temp.as_anon();
select throws_ok($$ select public.moderate_account('00000000-0000-0000-0000-00000000a001', 'dismiss') $$,
  '42501', null, 'visitors decide nothing');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a003', 'moderator');
select throws_ok($$ select public.moderate_account('00000000-0000-0000-0000-00000000a001', 'hide', 'Note') $$,
  '22023', 'action_not_allowed', 'an account is not hidden');
select throws_ok($$ select public.moderate_account('00000000-0000-0000-0000-00000000a009', 'dismiss') $$,
  'P0002', 'account_not_found', 'an unknown account gets no decision');
select throws_ok($$ select public.moderate_account('00000000-0000-0000-0000-00000000a002', 'dismiss') $$,
  '22023', 'no_open_report', 'there is nothing to dismiss without a report');
select throws_ok($$ select public.moderate_account('00000000-0000-0000-0000-00000000a002', 'remove_name') $$,
  '22023', 'no_public_name', 'there is no name to remove');
select throws_ok($$ select public.moderate('account', null, 'dismiss') $$,
  'P0002', 'target_not_found', 'moderate() is for content');
select throws_ok($$ select public.moderate('world', 9951, 'remove_name') $$,
  '23514', null, 'a world has no public name to remove');
select throws_ok(
  $$ insert into public.moderation_actions (action, target, owner_id) values ('remove_name', 'account', '00000000-0000-0000-0000-00000000a001') $$,
  '23514', null, 'the removal of a name holds the name');
select throws_ok(
  $$ insert into public.moderation_actions (action, target, owner_id, removed_name) values ('dismiss', 'account', '00000000-0000-0000-0000-00000000a001', 'Tarn') $$,
  '23514', null, 'no other decision does');
select throws_ok(
  $$ update public.profiles set name = 'Moderated' where user_id = '00000000-0000-0000-0000-00000000a001' $$,
  '42501', null, 'moderators choose nobody''s name');

select lives_ok($$ select public.moderate_account('00000000-0000-0000-0000-00000000a001', 'remove_name') $$,
  'a moderator removes a name');
select results_eq(
  $$ select action::text, target_id, owner_id, actor_id, note, removed_name from public.moderation_actions where target = 'account' $$,
  $$ values ('remove_name', null::bigint, '00000000-0000-0000-0000-00000000a001'::uuid, '00000000-0000-0000-0000-00000000a003'::uuid, null, 'Tarn Hollow') $$,
  'the history keeps the removed name');
select results_eq(
  $$ select target::text, status::text from public.content_reports where owner_id = '00000000-0000-0000-0000-00000000a001' order by id $$,
  $$ values ('account', 'resolved'), ('world', 'open') $$,
  'removing the name closes the reports on the account, not those on its content');

select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');
select is(public.account_overview() -> 'profile', '{"name": null, "nameRemoved": true, "isPublic": true}', 'the person is told');
select is(public.export_account() -> 'account' -> 'publicProfile' ->> 'name_removed_at' is not null, true,
  'the export holds the profile');
select is(jsonb_path_query_array(public.export_account(), '$.moderationDecisions[*].removedName'), '["Tarn Hollow"]',
  'the export holds the decision');
select throws_ok(
  format('update public.profiles set name = %L where user_id = auth.uid()', refused),
  '22023', 'name_removed', format('%L was removed by a moderator', refused)
) from unnest(array['Tarn Hollow', 'tarn hollow', 'TARN  HOLLOW', 'Ta rn Hollow', 'TarnHollow']) refused;
select is(public.my_profile() -> 'nameRemoved', 'true', 'a refused name leaves the notice');
update public.profiles set name = 'Wren Dale' where user_id = auth.uid();
select is(public.my_profile(), '{"name": "Wren Dale", "nameRemoved": false, "isPublic": true}', 'a new name ends the notice');
update public.profiles set name = null where user_id = auth.uid();
select is(public.my_profile(), '{"name": null, "nameRemoved": false, "isPublic": true}', 'clearing one''s own name is not a removal');
update public.profiles set name = 'Wren Dale' where user_id = auth.uid();

select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select lives_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a001', 'insults') $$,
  'an account can be reported again after a decision');
select lives_ok($$ update public.profiles set name = 'Tarn Hollow' where user_id = auth.uid() $$,
  'a name removed from one account stays free for another');
update public.profiles set name = null where user_id = auth.uid();
select pg_temp.as_user('00000000-0000-0000-0000-00000000a003', 'moderator');
select is((public.moderate_account('00000000-0000-0000-0000-00000000a001', 'dismiss')).note, null, 'a moderator dismisses the reports');
select is((select status::text from public.content_reports where target = 'account' order by id desc limit 1),
  'dismissed', 'the report is dismissed');
select is(pg_temp.names(), 'a001 Wren Dale, a002 -, a003 -', 'dismissing leaves the name');

-- One's own account --------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000a003', 'moderator');
update public.profiles set name = 'Judge' where user_id = auth.uid();
select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a003', 'insults');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a003', 'moderator');
select throws_ok(
  format('select public.moderate_account(auth.uid(), %L)', refused),
  '22023', 'own_account', format('moderators do not %s for themselves', refused)
) from unnest(array['dismiss', 'remove_name']) refused;
select is_empty(
  $$ update public.content_reports set status = 'dismissed' where target = 'account' and owner_id = auth.uid() returning id $$,
  'nor by writing to the reports');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a002', 'moderator');
select is((public.moderate_account('00000000-0000-0000-0000-00000000a003', 'dismiss')).owner_id,
  '00000000-0000-0000-0000-00000000a003'::uuid, 'another moderator decides about a moderator');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a003', 'moderator');
update public.profiles set name = null where user_id = auth.uid();

-- A closed account ---------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');
insert into public.account_deletions default values;
select is(public.my_profile() ->> 'name', 'Wren Dale', 'the owner of a closed account still reads their name');
select is(public.my_profile() -> 'isPublic', 'false', 'and knows nobody else sees their profile');
select pg_temp.as_anon();
select is(pg_temp.names(), 'none', 'visitors see no profile of a closed account');
select pg_temp.as_admin();
update public.profiles set name = 'Other' where user_id = '00000000-0000-0000-0000-00000000a002';
select pg_temp.as_user('00000000-0000-0000-0000-00000000a003', 'moderator');
select results_eq(
  $$ select right(id::text, 4), public.has_public_profile(u) from public.users u where id::text like '%-00000000a00_' order by id $$,
  $$ values ('a001', false), ('a002', true), ('a003', false) $$,
  'moderators know who has a public profile: not a closed account, nor one with nothing public');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select is(public.has_public_profile(u), null, 'other people are not told') from public.users u where id = auth.uid();
select throws_ok(
  $$ insert into public.content_reports (target, owner_id, reason) values ('account', '00000000-0000-0000-0000-00000000a001', 'spam') $$,
  'P0002', 'report_target_not_found', 'a closed account cannot be reported');

select pg_temp.as_admin();
update public.account_deletions set due_at = now() where user_id = '00000000-0000-0000-0000-00000000a001';
select public.purge_closed_accounts();
select is_empty(
  $$ select user_id from public.profiles where user_id = '00000000-0000-0000-0000-00000000a001'
     union all select owner_id from public.content_reports where owner_id = '00000000-0000-0000-0000-00000000a001'
     union all select owner_id from public.moderation_actions where owner_id = '00000000-0000-0000-0000-00000000a001' $$,
  'erasing the account removes its profile, the reports on it and the decisions');

select * from finish();
rollback;
