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
create function pg_temp.sent(extra jsonb default '{}') returns jsonb language sql as $$
  select '{"name": "Ilse", "description": null, "pronouns": "en:she/her", "hidden": false, "calendarId": null,
    "birth": null, "death": null, "hiddenBirth": false, "hiddenDeath": false, "wiki": null,
    "categories": [], "sections": [], "relationships": []}'::jsonb || extra
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000fe01', 'gm-import@test.local'),
  ('00000000-0000-0000-0000-00000000fe02', 'other-import@test.local'),
  ('00000000-0000-0000-0000-00000000fe03', 'banned-import@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (96001, 'Target', '00000000-0000-0000-0000-00000000fe01', 'published'),
  (96002, 'Elsewhere', '00000000-0000-0000-0000-00000000fe01', 'published'),
  (96003, 'Of another', '00000000-0000-0000-0000-00000000fe02', 'published'),
  (96004, 'Of a banned GM', '00000000-0000-0000-0000-00000000fe03', 'published');
insert into public.calendars (id, name, world_id, today) values
  (96011, 'Harptos', 96001, '{"day":1,"month":0,"year":1}'), (96012, 'Other', 96002, '{"day":1,"month":0,"year":1}');
insert into public.character_categories (id, name, color, hidden, world_id) values
  (96021, 'Sailors', 'red', true, 96001), (96022, 'Nobles', 'red', false, 96002);
insert into public.characters (id, name, world_id, hidden) values
  (96031, 'Already here', 96001, false), (96032, 'Of the other world', 96002, false);
insert into public.account_bans (user_id, reasons) values
  ('00000000-0000-0000-0000-00000000fe03', array['spam']::public.report_reason[]);

select pg_temp.as_user('00000000-0000-0000-0000-00000000fe01');
create temp table made as select public.import_characters(96001,
  '[{"name": "Crew", "color": "blue", "hidden": false}, {"name": " SAILORS ", "color": "green", "hidden": false}]',
  jsonb_build_array(
    pg_temp.sent('{"calendarId": 96011, "birth": {"day": 3, "month": 1, "year": 1180}, "death": {"day": 1, "month": -1, "year": 1241},
      "hiddenDeath": true, "categories": [{"category": 0, "secret": true}, {"category": 1, "secret": false}],
      "sections": [{"title": "Story", "content": "<p>Sea.</p>", "hidden": false}, {"title": "Plot", "content": "", "hidden": true}],
      "relationships": [{"name": "sister", "hidden": true, "character": 1}, {"name": "ally", "hidden": false, "characterId": 96031},
        {"name": "sympathiser", "hidden": false, "category": 0}]}'),
    pg_temp.sent('{"name": "Mira", "hidden": true, "relationships": [{"name": "sister", "hidden": false, "character": 0}]}')
  )) as ids;

select is((select array_agg(name order by place) from made, unnest(ids) with ordinality as i(id, place) join public.characters c using (id)),
  array['Ilse', 'Mira'], 'gives the new ids in the order sent');
select results_eq(
  $$ select calendar_id, birth ->> 'month', death ->> 'year', hidden, pronouns from public.characters c, made where c.id = ids[1] $$,
  $$ values (96011::bigint, '1', null::text, false, 'en:she/her') $$, 'keeps the details, a hidden date left out of the row');
select is((select death ->> 'year' from public.character_hidden_dates, made where character_id = ids[1]), '1241', 'keeps the hidden date apart');
select results_eq(
  $$ select name, color::text, hidden from public.character_categories where world_id = 96001 order by name $$,
  $$ values ('Crew', 'blue', false), ('Sailors', 'red', true) $$, 'adds the missing category and leaves the existing one as it is');
select results_eq(
  $$ select cat.name, l.secret from public.character_categories_links l join public.character_categories cat on cat.id = l.character_category_id, made
     where l.character_id = ids[1] order by cat.name $$,
  $$ values ('Crew', true), ('Sailors', false) $$, 'links the categories, the secret one still secret');
select results_eq(
  $$ select title, position, hidden from public.character_sections, made where character_id = ids[1] order by position $$,
  $$ values ('Story', 0, false), ('Plot', 1, true) $$, 'keeps the sections in order');
select results_eq(
  $$ select r.name, r.hidden, case when r.target_character_id = ids[2] then 'new' when r.target_character_id = 96031 then 'here' else cat.name end
     from made, public.character_relationships r left join public.character_categories cat on cat.id = r.target_category_id
     where r.character_id = ids[1] order by r.id $$,
  $$ values ('sister', true, 'new'), ('ally', false, 'here'), ('sympathiser', false, 'Crew') $$,
  'links new characters, characters already here and categories');
select is((select r.target_character_id = ids[1] from public.character_relationships r, made where r.character_id = ids[2]), true, 'two new characters point at each other');
select is(public.import_characters(96001, '[]', '[]'), '{}'::bigint[], 'nothing to import');

select throws_ok($$ select public.import_characters(96003, '[]', jsonb_build_array(pg_temp.sent())) $$, 'P0002', 'world_not_found', 'not into the world of another');
select throws_ok($$ select public.import_characters(96001, '[]', jsonb_build_array(pg_temp.sent('{"calendarId": 96012}'))) $$, '42501', null, 'not with the calendar of another world');
select throws_ok($$ select public.import_characters(96001, '[]', jsonb_build_array(pg_temp.sent('{"name": "Half"}'), pg_temp.sent('{"relationships": [{"name": "x", "hidden": false, "characterId": 96032}]}'))) $$,
  '42501', null, 'no relationship to a character of another world');
select throws_ok($$ select public.import_characters(96001, '[]', jsonb_build_array(pg_temp.sent('{"relationships": [{"name": "x", "hidden": false, "character": 0}]}'))) $$,
  '23514', null, 'no relationship to oneself');
select is_empty($$ select 1 from public.characters where world_id = 96001 and name = 'Half' $$, 'a refused import keeps nothing');
select throws_ok($$ select public.import_characters(96001, '[]', (select jsonb_agg(pg_temp.sent()) from generate_series(1, 1998))) $$,
  '54000', 'too_many_rows', 'no more than 2,000 characters in a world');
select throws_ok($$ select public.import_characters(96001, (select jsonb_agg(jsonb_build_object('name', 'C' || g)) from generate_series(1, 49) g), '[]') $$,
  '54000', 'too_many_rows', 'no more than 50 categories in a world');

select pg_temp.as_user('00000000-0000-0000-0000-00000000fe03');
select throws_ok($$ select public.import_characters(96004, '[]', jsonb_build_array(pg_temp.sent())) $$, '42501', null, 'not by a banned account');
select pg_temp.as_anon();
select throws_ok($$ select public.import_characters(96001, '[]', '[]') $$, '42501', null, 'not by visitors');

select pg_temp.as_admin();
alter table public.characters disable trigger handle_updated_at;
update public.characters set updated_at = '2020-01-01' where id = 96031;
alter table public.characters enable trigger handle_updated_at;
insert into public.character_sections (character_id, title) values (96031, 'New');
select is((select updated_at from public.characters where id = 96031), now(), 'a section added later still marks the character as changed');

select * from finish();
rollback;
