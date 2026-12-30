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
  ('00000000-0000-0000-0000-00000000f901', 'gm-character-categories@test.local'),
  ('00000000-0000-0000-0000-00000000f902', 'other-character-categories@test.local'),
  ('00000000-0000-0000-0000-00000000f903', 'moderator-character-categories@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (92901, 'Public world', '00000000-0000-0000-0000-00000000f901', 'published'),
  (92902, 'Private world', '00000000-0000-0000-0000-00000000f901', 'draft'),
  (92903, 'Other world', '00000000-0000-0000-0000-00000000f902', 'published');
insert into public.character_categories (id, name, color, hidden, world_id) values
  (92911, 'Crew', 'sky', false, 92901),
  (92912, 'Forgers', 'violet', true, 92901),
  (92913, 'Gods', 'amber', false, 92901),
  (92914, 'Drafts', 'rose', false, 92902),
  (92915, 'Elsewhere', 'red', false, 92903);
insert into public.characters (id, name, world_id, hidden) values
  (92921, 'Ysolde', 92901, false),
  (92922, 'Joss', 92901, false),
  (92923, 'Tobin', 92901, true),
  (92924, 'Bear', 92901, false),
  (92925, 'Draft', 92902, false),
  (92926, 'Stranger', 92903, false);
insert into public.character_categories_links (character_id, character_category_id) values
  (92921, 92911), (92921, 92913), (92922, 92911), (92922, 92912), (92923, 92911), (92925, 92914), (92926, 92915);
insert into public.character_sections (character_id, title) values (92921, 'Story'), (92922, 'Story'), (92924, 'Story');

create function pg_temp.seen() returns text language sql as $$
  select format('categories %s | characters %s | links %s | sections %s',
    (select string_agg(id - 92910 || '', ' ' order by id) from public.character_categories where id between 92911 and 92915),
    (select string_agg(id - 92920 || '', ' ' order by id) from public.characters where id between 92921 and 92926),
    (select string_agg(character_id - 92920 || ':' || character_category_id - 92910, ' ' order by character_id, character_category_id)
      from public.character_categories_links where character_id between 92921 and 92926),
    (select string_agg(character_id - 92920 || '', ' ' order by character_id) from public.character_sections where character_id between 92921 and 92926))
$$;
create function pg_temp.categories_of(target bigint) returns jsonb language sql as $$
  select coalesce(jsonb_agg(l.character_category_id - 92910 order by l.character_category_id), '[]')
  from public.character_categories_links l where l.character_id = target
$$;
create function pg_temp.given() returns jsonb language sql as $$
  select jsonb_object_agg(c.id - 92920, pg_temp.categories_of(c.id) || to_jsonb(c.hidden))
  from public.characters c where c.id between 92921 and 92926
$$;

select pg_temp.as_anon();
select is(pg_temp.seen(), 'categories 1 3 5 | characters 1 4 6 | links 1:1 1:3 6:5 | sections 1 4',
  'visitors see neither a private category, nor its characters, even in a public one too, nor their categories and sections');
select throws_ok($$ insert into public.character_categories (name, world_id) values ('New', 92901) $$, '42501', null,
  'visitors add no category');
select throws_ok($$ insert into public.character_categories_links values (92924, 92911) $$, '42501', null,
  'nor give one to a character');
select throws_ok($$ delete from public.character_categories_links where character_id = 92921 $$, '42501', null,
  'nor take one away');
select ok(not has_function_privilege('anon', f, 'execute'), 'visitors may not even try ' || f)
from unnest(array['public.update_character_categories(bigint, jsonb)', 'public.update_characters(bigint, bigint[], jsonb)']) f;

select pg_temp.as_user('00000000-0000-0000-0000-00000000f902');
select is(pg_temp.seen(), 'categories 1 3 5 | characters 1 4 6 | links 1:1 1:3 6:5 | sections 1 4', 'other people see the same');
select throws_ok($$ insert into public.character_categories (name, world_id) values ('New', 92901) $$, '42501', null,
  'other people add no category');
select is_empty($$ update public.character_categories set name = 'Hacked' where id = 92911 returning id $$, 'nor change one');
select is_empty($$ delete from public.character_categories where id = 92911 returning id $$, 'nor delete one');
select throws_ok($$ select public.update_character_categories(92901, '[]') $$, 'P0002', 'world_not_found',
  'nor replace the list');
select throws_ok(format('insert into public.character_categories_links values (92921, %s)', id), '42501', null, 'nor give ' || case_name)
from (values (92912, 'one of its world'), (92915, 'one of theirs')) category (id, case_name);
select is_empty($$ delete from public.character_categories_links where character_id = 92921 returning character_id $$,
  'nor take one away');
select throws_ok($$ select public.update_characters(92901, '{92921}', '{"hidden":true}') $$, '22023', 'unknown_character',
  'nor change several characters');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f901');
select is(pg_temp.seen(), 'categories 1 2 3 4 5 | characters 1 2 3 4 5 6 | links 1:1 1:3 2:1 2:2 3:1 5:4 6:5 | sections 1 2 4', 'the GM sees everything of their worlds');

select throws_ok(format('insert into public.character_categories (name, world_id) values (%L, 92901)', name), '23514', null, case_name)
from (values
  ('x' || repeat(' ', 64), 'spaces around a name count in its 64 characters'),
  (E'\t\n', 'tabs and line breaks do not make a name')
) refused (name, case_name);

select throws_ok(statement, code, message, format('a category of another world is refused: %s', case_name))
from (values
  ('link', $$ insert into public.character_categories_links values (92921, 92915) $$, '42501', null),
  ('link, own other world', $$ insert into public.character_categories_links values (92921, 92914) $$, '42501', null),
  ('changed link', $$ update public.character_categories_links set character_category_id = 92914 where character_id = 92921 $$, '42501', null),
  ('character moved to it', $$ update public.characters set world_id = 92902 where id = 92921 $$, '42501', null),
  ('save_character, new', $$ select public.save_character('{"name":"New","hidden":true,"categoryIds":[92911,92914]}', null, 92901) $$, '22023', 'unknown_category'),
  ('save_character', $$ select public.save_character('{"name":"Ysolde","hidden":false,"categoryIds":[92915]}', 92921) $$, '22023', 'unknown_category'),
  ('update_characters, added', $$ select public.update_characters(92901, '{92921}', '{"addCategoryIds":[92914]}') $$, '22023', 'unknown_category'),
  ('update_characters, removed', $$ select public.update_characters(92901, '{92921}', '{"removeCategoryIds":[92914]}') $$, '22023', 'unknown_category')
) refused (case_name, statement, code, message);
select throws_ok($$ update public.characters set category = 92911 where id = 92924 $$, '42501', null,
  'the column that held the only category is no longer written');

select lives_ok($$ select public.save_character('{"name":"Ysolde","hidden":false}', 92921) $$, 'a save without categories');
select is(pg_temp.categories_of(92921), '[1,3]', 'keeps the stored ones');
select lives_ok($$ select public.save_character('{"name":"Ysolde","hidden":false,"categoryIds":[92912,92913,92912]}', 92921) $$, 'a save with others');
select is(pg_temp.categories_of(92921), '[2,3]', 'replaces them');
select lives_ok($$ select public.save_character('{"name":"Ysolde","hidden":false,"categoryIds":[]}', 92921) $$, 'a save with none');
select is(pg_temp.categories_of(92921), '[]', 'removes them');
create temp table added as select public.save_character('{"name":"Mira","hidden":true,"categoryIds":[92911,92913]}', null, 92901) as id;
select is(pg_temp.categories_of((select id from added)), '[1,3]', 'a new character may have several');

select pg_temp.as_admin();
alter table public.characters disable trigger handle_updated_at;
update public.characters set updated_at = '2020-01-01' where world_id = 92901;
alter table public.characters enable trigger handle_updated_at;
select pg_temp.as_user('00000000-0000-0000-0000-00000000f901');
select lives_ok($$ select public.update_characters(92901, '{92921,92923,92921}', '{"addCategoryIds":[92911,92913]}') $$,
  'the GM adds categories to several characters, one given twice counting once');
select is(pg_temp.given(), '{"1":[1,3,false],"2":[1,2,false],"3":[1,3,true],"4":[false],"5":[4,false],"6":[5,false]}',
  'their visibility and the other characters are kept');
select results_eq($$ select id from public.characters where world_id = 92901 and updated_at > '2020-01-01' order by id $$,
  array[92921::bigint, 92923], 'they alone count as edited');
select lives_ok($$ select public.update_characters(92901, '{92921,92922,92923}', '{"removeCategoryIds":[92911]}') $$, 'the GM removes one');
select lives_ok($$ select public.update_characters(92901, '{92923,92924}', '{"hidden":false}') $$, 'or changes the visibility');
select lives_ok($$ select public.update_characters(92901, '{92924}', '{"addCategoryIds":[92911],"removeCategoryIds":[92913],"hidden":true}') $$, 'or all of it');
select is(pg_temp.given(), '{"1":[3,false],"2":[2,false],"3":[3,false],"4":[1,true],"5":[4,false],"6":[5,false]}',
  'and only that');
select throws_ok(format($$ select public.update_characters(92901, '{92921,%s}', '{"hidden":true}') $$, id), '22023', 'unknown_character', case_name)
from (values (92925, 'a character of another world is refused'), (1, 'so is one deleted meanwhile')) other (id, case_name);
select is((select hidden from public.characters where id = 92921), false, 'and none is changed');

select throws_ok(format('select public.update_character_categories(%s, %L)', world, list), code, message, format('refused: %s', case_name))
from (values
  ('a blank name', 92901, '[{"name":"  "}]', '23514', null),
  ('a long name', 92901, jsonb_build_array(jsonb_build_object('name', repeat('x', 65)))::text, '23514', null),
  ('the same name twice', 92901, '[{"name":"Crew"},{"name":" crew"}]', '23505', 'same_category_name'),
  ('the category of another world', 92901, '[{"id":92914,"name":"Drafts"}]', '22023', 'unknown_category'),
  ('the same category twice', 92901, '[{"id":92911,"name":"Crew"},{"id":92911,"name":"Gods"}]', '22023', 'unknown_category'),
  ('51 categories', 92901, (select jsonb_agg(jsonb_build_object('name', 'C' || i)) from generate_series(1, 51) i)::text, '22023', 'too_many_categories'),
  ('no list', 92901, '{}', '22023', 'too_many_categories'),
  ('a world that is not theirs', 92903, '[]', 'P0002', 'world_not_found'),
  ('a world that does not exist', 1, '[]', 'P0002', 'world_not_found')
) refused (case_name, world, list, code, message);

select lives_ok($$ select public.update_character_categories(92901, '[
  {"id":92911,"name":"Gods","color":"sky"},
  {"id":92913,"name":" Crew ","color":"lime","hidden":true},
  {"name":"Merchants","color":"emerald"},
  {"name":"Strays"}
]') $$, 'the GM keeps, swaps, hides, adds and deletes in one save');
select results_eq(
  $$ select name, color::text, hidden from public.character_categories where world_id = 92901 order by name $$,
  $$ values ('Crew', 'lime', true), ('Gods', 'sky', false), ('Merchants', 'emerald', false), ('Strays', 'black', false) $$,
  'names are trimmed, new ones are public and black by default');
select is(pg_temp.given(), '{"1":[3,false],"2":[false],"3":[3,false],"4":[1,true],"5":[4,false],"6":[5,false]}',
  'characters keep a kept category, and lose the deleted one');
select is((select count(*)::int from public.character_categories where id in (92914, 92915)), 2, 'the other worlds keep theirs');
select lives_ok($$ select public.update_character_categories(92901,
  (select jsonb_agg(jsonb_build_object('name', 'C' || i)) from generate_series(1, 50) i)) $$, 'a world may have 50 categories');
select throws_ok($$ insert into public.character_categories (name, world_id) values ('One more', 92901) $$, '54000', 'too_many_rows',
  'and not one more');
select lives_ok($$ insert into public.character_categories_links
  select 92924, id from (select id from public.character_categories where world_id = 92901 order by id limit 10) first_ones $$,
  'a character may have 10 categories');
select throws_ok($$ insert into public.character_categories_links
  select 92924, max(id) from public.character_categories where world_id = 92901 $$, '54000', 'too_many_rows', 'and not one more');
select lives_ok($$ select public.update_character_categories(92901, '[]') $$, 'every category can go');
select is((select count(*)::int from public.characters where world_id = 92901), 5, 'and every character stays');

select pg_temp.as_admin();
insert into public.character_categories (id, name, hidden, world_id) values (92916, 'Forgers', false, 92901);
insert into public.character_categories_links values (92922, 92916);
select pg_temp.as_user('00000000-0000-0000-0000-00000000f902');
insert into public.content_reports (target, target_id, reason) values ('character', 92922, 'spam');
select pg_temp.as_admin();
update public.character_categories set hidden = true where id = 92916;
select pg_temp.as_user('00000000-0000-0000-0000-00000000f902');
select throws_ok($$ insert into public.content_reports (target, target_id, reason) values ('character', 92922, 'violent') $$,
  'P0002', 'report_target_not_found', 'a character of a private category cannot be reported');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f903', 'moderator');
select isnt_empty($$ select id from public.characters where id = 92922 $$, 'a moderator still reads one reported before');
select is_empty($$ select id from public.character_categories where id = 92916 $$, 'without its private category');
select isnt_empty($$ select 1 from public.character_categories_links where character_id = 92922 and character_category_id = 92916 $$,
  'knowing only that it has one');
select is(
  (select jsonb_object_agg(c.id - 92920, c.has_private_category) from public.characters c where c.id in (92921, 92922)),
  '{"1": false, "2": true}', 'and which characters one makes private');
select throws_ok($$ select public.update_characters(92901, '{92922}', '{"hidden":true}') $$, '42501', 'moderators_cannot_edit',
  'and does not edit it');
select lives_ok($$ select public.moderate('character', 92922, 'hide', 'Spam') $$, 'but may hide it');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f902');
select is((select c.has_private_category from public.characters c where c.id = 92921), null, 'other people are told nothing');
select is(public.has_private_category(jsonb_populate_record(null::public.characters, '{"id":92922}')), null,
  'even when they ask about a character they cannot read');
select ok(not has_function_privilege('anon', 'public.has_private_category(public.characters)', 'execute'), 'visitors may not even ask');

select * from finish();
rollback;
