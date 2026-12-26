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
create function pg_temp.mains(world bigint) returns bigint[] language sql as $$
  select coalesce(array_agg(c.id order by c.id) filter (where public.is_main(c)), '{}')
  from public.calendars c where c.world_id = world
$$;
create function pg_temp.edited() returns boolean language sql as $$
  select public.edited_since_review(c) from public.calendars c where id = 92411
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000f401', 'gm-main@test.local'),
  ('00000000-0000-0000-0000-00000000f402', 'moderator-main@test.local'),
  ('00000000-0000-0000-0000-00000000f403', 'other-main@test.local');
insert into public.worlds (id, name, gm_id, state, updated_at) values
  (92401, 'World', '00000000-0000-0000-0000-00000000f401', 'published', '2026-01-01'),
  (92402, 'Other world', '00000000-0000-0000-0000-00000000f403', 'published', '2026-01-01');
insert into public.calendars (id, name, world_id, today, state, review_status, reviewed_at, created_at, updated_at) values
  (92411, 'First', 92401, '{"day":1,"month":0,"year":1}', 'published', 'approved', '2026-02-01', '2026-01-01', '2026-01-01'),
  (92412, 'Second', 92401, '{"day":1,"month":0,"year":1}', 'published', 'approved', '2026-02-01', '2026-01-01', '2026-01-01'),
  (92413, 'Private', 92401, '{"day":1,"month":0,"year":1}', 'draft', 'pending', null, '2026-01-01', '2026-01-01'),
  (92421, 'Elsewhere', 92402, '{"day":1,"month":0,"year":1}', 'published', 'pending', null, '2026-01-01', '2026-01-01');

select col_is_null('public', 'worlds', 'main_calendar_id', 'a world may have no choice yet');
select is(
  (select count(*)::int from pg_constraint
   where contype = 'f' and conrelid = 'public.worlds'::regclass and confrelid = 'public.calendars'::regclass),
  0, 'worlds have no foreign key to calendars'
);

-- Default --------------------------------------------------------------------------------------
select is(pg_temp.mains(92401), '{92411}', 'the oldest calendar is the main one');
select is(pg_temp.mains(92402), '{92421}', 'so is a lone calendar');

-- The GM's choice ------------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000f401');
select lives_ok($$ update public.worlds set main_calendar_id = 92412 where id = 92401 $$, 'the GM chooses another');
select is(pg_temp.mains(92401), '{92412}', 'it is the only main one');
select is((select updated_at from public.worlds where id = 92401), '2026-01-01'::timestamptz, 'the world does not count as updated');
select is(pg_temp.edited(), false, 'nor its calendars as edited since their review');
select pg_temp.as_anon();
select is(pg_temp.mains(92401), '{92412}', 'visitors see it too');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f401');
select lives_ok(
  $$ update public.worlds set main_calendar_id = 92411, name = 'Renamed' where id = 92401 $$,
  'a choice sent with a new name'
);
select is(pg_temp.edited(), true, 'counts as an edit');

select lives_ok($$ update public.worlds set main_calendar_id = 92421 where id = 92401 $$, 'the calendar of another world');
select is(pg_temp.mains(92401), '{92411}', 'is ignored');
select is(pg_temp.mains(92402), '{92421}', 'and changes nothing there');

select lives_ok($$ update public.worlds set main_calendar_id = 92412 where id = 92401 $$, 'the GM chooses the second again');
select lives_ok($$ delete from public.calendars where id = 92412 $$, 'then deletes it');
select is(pg_temp.mains(92401), '{92411}', 'the oldest left takes over');

-- A private main calendar ----------------------------------------------------------------------
select lives_ok($$ update public.worlds set main_calendar_id = 92413 where id = 92401 $$, 'the GM chooses a private one');
select is(pg_temp.mains(92401), '{92413}', 'and sees it as the main one');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f403');
select is(pg_temp.mains(92401), '{}', 'others see no main calendar, and no other one named');
select pg_temp.as_anon();
select is(pg_temp.mains(92401), '{}', 'nor do visitors');

-- Who may choose -------------------------------------------------------------------------------
select throws_ok($$ update public.worlds set main_calendar_id = 92411 where id = 92401 $$, '42501', null, 'visitors choose nothing');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f403');
select is_empty(
  $$ update public.worlds set main_calendar_id = 92411 where id = 92401 returning id $$,
  'someone else changes nothing'
);
select pg_temp.as_user('00000000-0000-0000-0000-00000000f402', 'moderator');
select throws_ok($$ update public.worlds set main_calendar_id = 92411 where id = 92401 $$,
  '42501', 'moderators_cannot_edit', 'a moderator cannot choose for the owner');

select pg_temp.as_admin();
insert into public.account_bans (user_id, reasons) values ('00000000-0000-0000-0000-00000000f401', '{spam}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f401');
select throws_ok($$ update public.worlds set main_calendar_id = 92411 where id = 92401 $$,
  '42501', null, 'nor can a banned GM');

select pg_temp.as_admin();
select is((select main_calendar_id from public.worlds where id = 92401), 92413::bigint, 'and the choice stays');

select * from finish();
rollback;
