-- Functions and triggers: new-user setup, JWT role hook, short ids, updated_at, authorize().
begin;
select no_plan();

-- New users ----------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000e001', 'new@test.local');

select results_eq(
  $$ select username from public.users where id = '00000000-0000-0000-0000-00000000e001' $$,
  array['new@test.local'], 'a new account gets a profile named after its email');
select results_eq(
  $$ select role::text from public.user_roles where user_id = '00000000-0000-0000-0000-00000000e001' $$,
  array['user'], 'a new account gets the "user" role');

-- JWT role hook ------------------------------------------------------------------------
create function pg_temp.hook_claims(uid uuid) returns jsonb language sql as $$
  select public.custom_access_token_hook(jsonb_build_object(
    'user_id', uid,
    'claims', jsonb_build_object('sub', uid, 'role', 'authenticated', 'email', 'new@test.local')
  )) -> 'claims'
$$;

select is(pg_temp.hook_claims('00000000-0000-0000-0000-00000000e001') ->> 'user_role', 'user',
  'the hook adds the user''s role to the token');
select is(pg_temp.hook_claims('00000000-0000-0000-0000-00000000e001') ->> 'email', 'new@test.local',
  'the hook keeps the other claims');

delete from public.user_roles where user_id = '00000000-0000-0000-0000-00000000e001';
select ok(pg_temp.hook_claims('00000000-0000-0000-0000-00000000e001') ? 'user_role'
    and pg_temp.hook_claims('00000000-0000-0000-0000-00000000e001') -> 'user_role' = 'null'::jsonb,
  'a user without role gets a null user_role claim');

select ok(has_function_privilege('supabase_auth_admin', 'public.custom_access_token_hook(jsonb)', 'execute'),
  'Supabase Auth can run the hook');
select ok(not has_function_privilege('authenticated', 'public.custom_access_token_hook(jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.custom_access_token_hook(jsonb)', 'execute'),
  'API callers cannot run the hook');

-- Calendar short ids -----------------------------------------------------------------
insert into public.worlds (id, name, gm_id) values (9951, 'World', '00000000-0000-0000-0000-00000000e001');
insert into public.calendars (id, name, world_id, today) values
  (9961, 'One', 9951, '{"day":1,"month":0,"year":1}'),
  (9962, 'Two', 9951, '{"day":1,"month":0,"year":1}');

select ok((select bool_and(short_id ~ '^[A-Za-z0-9_-]{11}$') from public.calendars where id in (9961, 9962)),
  'calendars get an 11-character URL-safe short id');
select isnt((select short_id from public.calendars where id = 9961), (select short_id from public.calendars where id = 9962),
  'short ids differ');
select is((select short_id from public.calendars where id = 9961),
  (select short_id from public.calendars where id = 9961), 'the short id is stored, not recomputed');

-- updated_at triggers ------------------------------------------------------------------
select ok((select updated_at is null from public.worlds where id = 9951), 'a new world has no updated_at');
update public.worlds set name = 'Renamed' where id = 9951;
update public.calendars set name = 'Renamed' where id = 9961;
select ok((select updated_at is not null from public.worlds where id = 9951), 'editing a world sets updated_at');
select ok((select updated_at is not null from public.calendars where id = 9961), 'editing a calendar sets updated_at');

-- authorize(): role-based permissions read from the token's user_role claim ----------------------
insert into public.role_permissions (role, permission) values ('sa', 'events.see.hidden')
  on conflict do nothing;

select set_config('request.jwt.claims', '{"user_role": "sa"}', true);
select ok(public.authorize('events.see.hidden'), 'a super admin may see hidden events');
select set_config('request.jwt.claims', '{"user_role": "user"}', true);
select ok(not public.authorize('events.see.hidden'), 'a regular user may not');
select set_config('request.jwt.claims', '', true);

select * from finish();
rollback;
