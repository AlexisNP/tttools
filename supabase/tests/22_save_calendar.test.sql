begin;
select no_plan();

create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000e001', 'gm-save@test.local'),
  ('00000000-0000-0000-0000-00000000e002', 'other-save@test.local');
insert into public.worlds (id, name, state, gm_id) values
  (9801, 'World', 'published', '00000000-0000-0000-0000-00000000e001'),
  (9802, 'Second world', 'draft', '00000000-0000-0000-0000-00000000e001'),
  (9803, 'Someone else''s', 'published', '00000000-0000-0000-0000-00000000e002');
insert into public.calendars (id, name, world_id, state, color, today, weekdays, week_start) values
  (9811, 'Before', 9801, 'published', 'red', '{"day":1,"month":0,"year":1}', '["One","Two"]', 1),
  (9812, 'Elsewhere', 9801, 'published', 'red', '{"day":1,"month":0,"year":1}', '[]', 0);
insert into public.calendar_months (id, name, days, position, calendar_id) values
  (98111, 'Primo', 30, 0, 9811), (98112, 'Secundo', 30, 1, 9811), (98121, 'Primo', 30, 0, 9812);
insert into public.calendar_event_categories (id, name, calendar_id) values (98113, 'Feast', 9811);
insert into public.calendar_moons (name, cycle, calendar_id) values ('Ilia', 28, 9811);
insert into public.calendar_events (id, title, start_date, orphaned, calendar_id) values
  (98114, 'Last day', '{"day":30,"month":0,"year":1}', false, 9811),
  (98115, 'Was orphaned', '{"day":2,"month":0,"year":1}', true, 9811),
  (98116, 'Untouched', '{"day":3,"month":0,"year":1}', false, 9811),
  (98122, 'Elsewhere', '{"day":3,"month":0,"year":1}', false, 9812);

create function pg_temp.state_of(calendar bigint) returns jsonb language sql as $$
  select jsonb_build_object(
    'calendar', (select jsonb_build_array(c.name, c.world_id, c.state, c.color, c.today, c.weekdays, c.week_start)
      from public.calendars c where c.id = calendar),
    'months', (select jsonb_agg(jsonb_build_array(m.id, m.name, m.days) order by m.position)
      from public.calendar_months m where m.calendar_id = calendar),
    'categories', (select jsonb_agg(k.name order by k.name)
      from public.calendar_event_categories k where k.calendar_id = calendar),
    'moons', (select jsonb_agg(n.name order by n.id) from public.calendar_moons n where n.calendar_id = calendar),
    'orphans', (select jsonb_agg(e.id order by e.id)
      from public.calendar_events e where e.calendar_id = calendar and e.orphaned))
$$;
create temp table before as select pg_temp.state_of(9811) as state;
grant select on before to authenticated;

create function pg_temp.save(categories jsonb, moons jsonb, details jsonb) returns void language sql as $$
  select public.save_calendar(
    target_calendar => 9811,
    new_months => '[{"id":98111,"name":"Renamed","days":29},{"id":98112,"name":"Secundo","days":30}]',
    new_leap_rules => '[]', new_seasons => '[]', new_eras => '[]',
    orphan_events => '{98114,98122}', restore_events => '{98115}',
    new_categories => categories, new_moons => moons, new_details => details)
$$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');

select throws_ok($$ select pg_temp.save('[{"id":1,"name":"Gone"}]', null, null) $$,
  '22023', 'unknown_category', 'a category deleted meanwhile is refused');
select is(pg_temp.state_of(9811), (select state from before), 'and nothing is saved, the months included');
select throws_ok($$ select pg_temp.save('[]', '[{"name":"A","cycle":3},{"name":"a","cycle":4}]', null) $$,
  '23505', 'same_moon_name', 'two moons with the same name are refused');
select is(pg_temp.state_of(9811), (select state from before), 'and nothing is saved, the categories included');
select throws_ok($$ select pg_temp.save('[]', '[]', '{"color":"nope"}') $$,
  '22P02', null, 'an unknown colour is refused');
select throws_ok($$ select pg_temp.save('[]', '[]', '{"world_id":9803}') $$,
  '42501', null, 'so is someone else''s world');
select is(pg_temp.state_of(9811), (select state from before), 'and nothing is saved');

select lives_ok($$ select pg_temp.save(null, null, null) $$, 'months alone can be saved');
select is(pg_temp.state_of(9811) - 'months' - 'orphans', (select state - 'months' - 'orphans' from before),
  'the rest is then kept');
select is(pg_temp.state_of(9811) -> 'months', '[[98111,"Renamed",29],[98112,"Secundo",30]]', 'the months are saved');
select is(pg_temp.state_of(9811) -> 'orphans', '[98114]', 'events are marked orphaned, or no longer');
select is(pg_temp.state_of(9812) -> 'orphans', 'null', 'never those of another calendar');

select lives_ok($$ select pg_temp.save('[{"name":"New"}]', '[{"name":"Sela","cycle":10}]',
  '{"name":"After","world_id":9802,"state":"draft","color":null,"weekdays":[],"week_start":0}') $$,
  'everything can be saved at once');
select is(pg_temp.state_of(9811) -> 'calendar',
  '["After",9802,"draft",null,{"day":1,"month":0,"year":1},[],0]', 'the calendar''s own fields are saved');
select is(pg_temp.state_of(9811) -> 'categories', '["New"]', 'its categories too');
select is(pg_temp.state_of(9811) -> 'moons', '["Sela"]', 'and its moons');

select pg_temp.as_user('00000000-0000-0000-0000-00000000e002');
select throws_ok($$ select pg_temp.save(null, null, null) $$,
  'P0002', 'calendar_not_found', 'another user cannot save it');
select pg_temp.as_admin();
select ok(not has_function_privilege('anon', (select p.oid from pg_proc p where p.proname = 'save_calendar'), 'execute'), 'nor a visitor');

select * from finish();
rollback;
