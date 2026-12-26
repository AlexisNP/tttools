begin;
select no_plan();

create function pg_temp.as_user(uid uuid, user_role text default 'user') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'user_role', user_role)::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000e301', 'gm-explore@test.local'),
  ('00000000-0000-0000-0000-00000000e302', 'moderator-explore@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (92301, 'World', '00000000-0000-0000-0000-00000000e301', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (92311, 'Calendar', 92301, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_months (id, name, days, position, calendar_id) values
  (92312, 'Primo', 30, 0, 92311);

create function pg_temp.listed() returns boolean language sql as $$
  select list_on_explore from public.calendars where id = 92311
$$;
create function pg_temp.save(details jsonb) returns void language sql as $$
  select public.save_calendar(92311, '[{"id":92312,"name":"Primo","days":30}]', '[]', '[]', '[]', new_details => details)
$$;

select col_not_null('public', 'calendars', 'list_on_explore', 'a calendar always says whether it goes on Explore');
select is(pg_temp.listed(), false, 'a new calendar does not');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e301');
select lives_ok($$ select pg_temp.save('{"list_on_explore":true}') $$, 'its owner can list it');
select is(pg_temp.listed(), true, 'and it is saved');
select lives_ok($$ select pg_temp.save('{"name":"Renamed"}') $$, 'a save that does not say');
select is(pg_temp.listed(), true, 'keeps the choice');
select lives_ok($$ select pg_temp.save('{"state":"draft"}') $$, 'a calendar made private');
select is(pg_temp.listed(), true, 'keeps it too');
select lives_ok($$ select pg_temp.save('{"state":"published","list_on_explore":false}') $$, 'its owner can take it off');
select is(pg_temp.listed(), false, 'and it is saved');
select lives_ok($$ insert into public.calendars (name, world_id, today, list_on_explore)
  values ('New', 92301, '{"day":1,"month":0,"year":1}', true) $$, 'a calendar can be created listed');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e302', 'moderator');
select throws_ok($$ update public.calendars set list_on_explore = true where id = 92311 $$,
  '42501', 'moderators_cannot_edit', 'a moderator cannot choose for the owner');
select pg_temp.as_admin();
select is(pg_temp.listed(), false, 'and nothing changes');

select * from finish();
rollback;
