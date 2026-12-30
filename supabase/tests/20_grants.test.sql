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

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000d001', 'gm@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9701, 'World', '00000000-0000-0000-0000-00000000d001', 'published');
insert into public.calendars (id, name, world_id, today, state, review_status, reviewed_at) values
  (9711, 'Calendar', 9701, '{"day":1,"month":0,"year":1}', 'published', 'approved', now() - interval '1 hour');
insert into public.calendar_months (id, name, days, position, calendar_id, updated_at) values
  (9713, 'Primo', 30, 0, 9711, null);
insert into public.calendar_event_categories (id, name, calendar_id, updated_at) values
  (9714, 'Category', 9711, null);
insert into public.calendar_events (id, title, start_date, calendar_id, created_at) values
  (9715, 'Event', '{"day":1,"month":0,"year":1}', 9711, now() - interval '2 hours');
insert into public.character_categories (id, name, world_id) values (9716, 'Crew', 9701);
create function pg_temp.edited() returns boolean language sql as $$
  select public.edited_since_review(c) from public.calendars c where id = 9711
$$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000d001');
select is(pg_temp.edited(), false, 'nothing is edited yet');
select throws_ok(q, '42501', null, 'refused: ' || q) from unnest(array[
  $$ insert into public.worlds (id, name, gm_id) values (1, 'W', auth.uid()) $$,
  $$ insert into public.calendars (id, name, world_id, today) values (1, 'C', 9701, '{"day":1,"month":0,"year":1}') $$,
  $$ insert into public.calendar_months (id, name, days, position, calendar_id) values (1, 'M', 30, 1, 9711) $$,
  $$ insert into public.calendar_events (title, start_date, calendar_id, created_at) values ('E', '{"day":1,"month":0,"year":1}', 9711, '2000-01-01') $$,
  $$ insert into public.character_categories (id, name, world_id) values (1, 'C', 9701) $$,
  $$ update public.character_categories set world_id = 9702 where id = 9716 $$,
  $$ update public.character_categories set updated_at = null where id = 9716 $$,
  $$ update public.characters set category = 9716 where id = 1 $$,
  $$ update public.character_categories_links set character_category_id = 9716 $$,
  $$ update public.worlds set id = 1 where id = 9701 $$,
  $$ update public.calendars set short_id = 'mine' where id = 9711 $$,
  $$ update public.calendars set updated_at = '2000-01-01' where id = 9711 $$,
  $$ update public.calendar_months set updated_at = null where id = 9713 $$,
  $$ update public.calendar_events set updated_at = null where id = 9715 $$,
  $$ update public.calendar_events set created_at = '2000-01-01' where id = 9715 $$
]) q;
select is(pg_temp.edited(), false, 'refused writes change nothing');

savepoint before_edits;
update public.calendar_months set name = 'Renamed' where id = 9713;
select is(pg_temp.edited(), true, 'a renamed month counts as an edit');
rollback to before_edits;
insert into public.calendar_months (name, days, position, calendar_id) values ('New', 30, 1, 9711);
select is(pg_temp.edited(), true, 'so does a new month');
rollback to before_edits;
update public.calendar_event_categories set name = 'Renamed' where id = 9714;
select is(pg_temp.edited(), true, 'so does a renamed category');
rollback to before_edits;
insert into public.calendar_moons (name, cycle, calendar_id) values ('Moon', 28, 9711);
select is(pg_temp.edited(), true, 'so does a new moon');
rollback to before_edits;

select lives_ok($$ select public.update_calendar_moons(9711, '[{"name":"Moon","cycle":28}]') $$,
  'the app still saves moons');
select lives_ok($$ select public.update_calendar_categories(9711, '[{"id":9714,"name":"Kept"},{"name":"New"}]') $$,
  'and categories');
select lives_ok($$ select public.update_calendar_months(9711, '[{"id":9713,"name":"Primo","days":30},{"name":"New","days":30}]', '[]') $$,
  'and months');

select throws_ok($$ update public.calendar_events set wiki = 'ftp://example.test' where id = 9715 $$,
  '23514', null, 'a wiki link is a web address');
select lives_ok($$ update public.calendar_events set wiki = 'HTTPS://example.test/a' where id = 9715 $$, 'in any case');
select lives_ok($$ update public.calendar_events set wiki = null where id = 9715 $$, 'or none');

select pg_temp.as_anon();
select throws_ok($$ insert into public.worlds (name) values ('W') $$, '42501', null, 'visitors add nothing');
select isnt_empty($$ select id from public.worlds where id = 9701 $$, 'visitors still read');
select pg_temp.as_admin();
select ok(not has_table_privilege('anon', 'public.worlds', 'truncate'), 'visitors cannot empty a table');

select * from finish();
rollback;
