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
create function pg_temp.d(year int, month int default 0, day int default 1) returns jsonb language sql immutable as $$
  select jsonb_build_object('day', day, 'month', month, 'year', year)
$$;
create function pg_temp.dates(target bigint) returns text language sql as $$
  select concat_ws(', ',
    'birth ' || (c.birth ->> 'year') || '/' || (c.birth ->> 'month') || '/' || (c.birth ->> 'day'),
    'death ' || (c.death ->> 'year') || '/' || (c.death ->> 'month') || '/' || (c.death ->> 'day'),
    'hidden birth ' || (h.birth ->> 'year') || '/' || (h.birth ->> 'month') || '/' || (h.birth ->> 'day'),
    'hidden death ' || (h.death ->> 'year') || '/' || (h.death ->> 'month') || '/' || (h.death ->> 'day'))
  from public.characters c left join public.character_hidden_dates h on h.character_id = c.id
  where c.id = target
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000f701', 'gm-characters@test.local'),
  ('00000000-0000-0000-0000-00000000f702', 'other-characters@test.local'),
  ('00000000-0000-0000-0000-00000000f703', 'moderator-characters@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (92701, 'Public world', '00000000-0000-0000-0000-00000000f701', 'published'),
  (92702, 'Private world', '00000000-0000-0000-0000-00000000f701', 'draft'),
  (92703, 'Other world', '00000000-0000-0000-0000-00000000f702', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (92711, 'Tides', 92701, pg_temp.d(1452), 'published'),
  (92712, 'Temple', 92701, pg_temp.d(1452), 'published'),
  (92713, 'Elsewhere', 92703, pg_temp.d(1452), 'published');
insert into public.calendar_months (id, name, days, position, calendar_id) values
  (92721, 'A', 30, 0, 92711), (92722, 'B', 30, 1, 92711), (92723, 'C', 30, 2, 92711);
insert into public.characters (id, name, birth, world_id, hidden, calendar_id) values
  (92731, 'Ysolde', pg_temp.d(1418, 1, 4), 92701, false, 92711),
  (92732, 'Private', pg_temp.d(1400), 92701, true, null),
  (92733, 'In a private world', pg_temp.d(1400), 92702, false, null);
insert into public.character_hidden_dates (character_id, death) values (92731, pg_temp.d(1452, 2, 19));
insert into public.character_sections (character_id, title, content, position, hidden)
select c, title, '<p>Text</p>', position, hidden
from unnest(array[92731, 92732, 92733]) c,
  (values ('Story', 0, false), ('Secret', 1, true)) s (title, position, hidden);

-- Tables ---------------------------------------------------------------------------------------
select policies_are('public', 'character_hidden_dates', array[
  'Allow GMs to manage their characters'' hidden dates',
  'Banned accounts cannot post'
], 'hidden dates have exactly the expected policies');
select policies_are('public', 'character_sections', array[
  'Allow GMs to manage their characters'' sections',
  'Allow public access to the sections of public characters',
  'Allow moderators to read the sections others can see',
  'Banned accounts cannot post'
], 'sections have exactly the expected policies');
select is(
  (select string_agg(confrelid::regclass::text, ', ' order by confrelid::regclass::text)
   from pg_constraint where contype = 'f' and conrelid = 'public.characters'::regclass),
  'calendars, character_categories, worlds', 'characters link to each table once');

-- Who sees what ----------------------------------------------------------------------------------
create function pg_temp.seen(what text) returns text language plpgsql as $$
declare
  result text;
begin
  execute case what
    when 'characters' then 'select string_agg(name, '', '' order by id) from public.characters where id between 92731 and 92733'
    else 'select string_agg(character_id - 92730 || '' '' || title, '', '' order by id) from public.character_sections where character_id between 92731 and 92733'
  end into result;
  return coalesce(result, 'nothing');
end $$;

select pg_temp.as_anon();
select is(pg_temp.seen('characters'), 'Ysolde', 'visitors see the public characters of public worlds');
select is(pg_temp.seen('sections'), '1 Story', 'and their public sections');
select is((select death from public.characters where id = 92731)::text, null, 'a hidden death is not in the row');
select throws_ok('select * from public.character_hidden_dates', '42501', null, 'visitors do not read hidden dates');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f702');
select is(pg_temp.seen('characters'), 'Ysolde', 'other people see the same');
select is(pg_temp.seen('sections'), '1 Story', 'and the same sections');
select is_empty('select * from public.character_hidden_dates', 'and no hidden date');
select is(pg_temp.dates(92731), 'birth 1418/1/4', 'joining the tables tells them nothing either');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f703', 'moderator');
select is_empty('select * from public.character_hidden_dates', 'nor do moderators read them');
select is(pg_temp.seen('sections'), '1 Story', 'nor private sections');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f701');
select is(pg_temp.seen('characters'), 'Ysolde, Private, In a private world', 'the GM sees all their characters');
select is(pg_temp.seen('sections'), '1 Story, 1 Secret, 2 Story, 2 Secret, 3 Story, 3 Secret', 'and all their sections');
select is(pg_temp.dates(92731), 'birth 1418/1/4, hidden death 1452/2/19', 'and the hidden date');

-- Saving -----------------------------------------------------------------------------------------
create temp table added as select public.save_character(jsonb_build_object(
  'name', 'Hask', 'description', 'Priest', 'hidden', false, 'calendarId', 92711, 'wiki', 'https://example.test/hask',
  'birth', pg_temp.d(1377), 'death', pg_temp.d(1449), 'hiddenBirth', true, 'hiddenDeath', true
), null, 92701) as id;
select results_eq(
  $$ select name, description, hidden, calendar_id, wiki, world_id, length(short_id) from public.characters where id = (select id from added) $$,
  $$ values ('Hask', 'Priest', false, 92711::bigint, 'https://example.test/hask', 92701::bigint, 11) $$,
  'the GM adds a character, which gets a short id');
select is(pg_temp.dates(id), 'hidden birth 1377/0/1, hidden death 1449/0/1', 'both dates can be hidden') from added;
select lives_ok($$ select public.save_character(jsonb_build_object(
  'name', 'Hask', 'hidden', false, 'birth', pg_temp.d(1377), 'death', pg_temp.d(1449), 'hiddenBirth', true
), (select id from added)) $$, 'the GM shows one');
select is(pg_temp.dates(id), 'death 1449/0/1, hidden birth 1377/0/1', 'which leaves the hidden table') from added;
select lives_ok($$ select public.save_character(jsonb_build_object(
  'name', 'Hask', 'hidden', false, 'birth', null, 'death', pg_temp.d(1449), 'hiddenBirth', true
), (select id from added)) $$, 'then removes the other');
select is(pg_temp.dates(id), 'death 1449/0/1', 'which stays nowhere') from added;
select lives_ok($$ select public.save_character('{"name":"Hask","hidden":true}', (select id from added)) $$, 'then both');
select is(pg_temp.dates(id), '', 'a character may have no date') from added;
select is((select concat(description, calendar_id, wiki) from public.characters where id = (select id from added)), '',
  'a field left out is emptied');
select lives_ok($$ select public.save_character('{"name":"Hask","hidden":true,"pronouns":"en:he/him, fr:il/lui"}', (select id from added)) $$,
  'the GM writes pronouns');
select is((select pronouns from public.characters where id = (select id from added)), 'en:he/him, fr:il/lui', 'which are kept as typed');
select lives_ok($$ select public.save_character('{"name":"Hask","hidden":true}', (select id from added)) $$,
  'a version of the app without the field saves');
select is((select pronouns from public.characters where id = (select id from added)), 'en:he/him, fr:il/lui', 'and leaves them alone');
select lives_ok($$ select public.save_character('{"name":"Hask","hidden":true,"pronouns":null}', (select id from added)) $$,
  'the GM removes them');
select is((select pronouns from public.characters where id = (select id from added)), null, 'and they are gone');

select throws_ok(format('select public.save_character(%L, %s, %s)', details, target, world), code, message, 'refused: ' || case_name)
from (values
  ('a blank name', '{"name":"  ","hidden":true}', 'null', '92701', '23514', null),
  ('a long name', jsonb_build_object('name', repeat('x', 121), 'hidden', true)::text, 'null', '92701', '23514', null),
  ('long pronouns', jsonb_build_object('name', 'X', 'hidden', true, 'pronouns', repeat('x', 121))::text, 'null', '92701', '23514', null),
  ('a date that is not one', '{"name":"X","hidden":true,"birth":{"day":1}}', 'null', '92701', '23514', null),
  ('a hidden date that is not one', '{"name":"X","hidden":true,"birth":{"day":1},"hiddenBirth":true}', 'null', '92701', '23514', null),
  ('a link that is not a web address', '{"name":"X","hidden":true,"wiki":"javascript:alert(1)"}', 'null', '92701', '23514', null),
  ('the calendar of another world', '{"name":"X","hidden":true,"calendarId":92713}', 'null', '92701', '42501', null),
  ('the same on an existing character', '{"name":"X","hidden":true,"calendarId":92713}', '92731', 'null', '42501', null),
  ('someone else''s world', '{"name":"X","hidden":true}', 'null', '92703', '42501', null),
  ('an unknown character', '{"name":"X","hidden":true}', '1', 'null', 'P0002', 'character_not_found')
) refused (case_name, details, target, world, code, message);
select throws_ok($$ update public.characters set short_id = 'mine' where id = 92731 $$, '42501', null, 'the GM does not choose the short id');
select throws_ok($$ insert into public.characters (name, world_id, short_id) values ('X', 92701, 'mine') $$, '42501', null, 'not even at first');

-- Sections ---------------------------------------------------------------------------------------
create function pg_temp.section_order() returns text language sql as $$
  select string_agg(title, ', ' order by position, id) from public.character_sections where character_id = 92731
$$;
create function pg_temp.sections(target bigint, reversed boolean) returns bigint[] language sql as $$
  select array_agg(id order by case when reversed then -id else id end) from public.character_sections where character_id = target
$$;
select lives_ok('select public.order_character_sections(92731, pg_temp.sections(92731, true))', 'the GM reorders the sections');
select is(pg_temp.section_order(), 'Secret, Story', 'the last one is first');
select throws_ok(format('select public.order_character_sections(92731, %L)', ids), '22023', 'unknown_section', 'refused order: ' || case_name)
from (values
  ('one missing', (pg_temp.sections(92731, false))[1:1]),
  ('one twice', array[(pg_temp.sections(92731, false))[1], (pg_temp.sections(92731, false))[1]]),
  ('another character''s', pg_temp.sections(92732, false)),
  ('one too many', pg_temp.sections(92731, false) || pg_temp.sections(92732, false))
) refused (case_name, ids);
select is(pg_temp.section_order(), 'Secret, Story', 'a refusal changes nothing');

select pg_temp.as_admin();
create function pg_temp.is_dated_by(change text) returns boolean language plpgsql as $$
declare
  dated boolean;
begin
  alter table public.characters disable trigger handle_updated_at;
  update public.characters set updated_at = '2026-01-01' where id = 92731;
  alter table public.characters enable trigger handle_updated_at;
  perform pg_temp.as_user('00000000-0000-0000-0000-00000000f701');
  execute change;
  perform pg_temp.as_admin();
  select updated_at = now() into dated from public.characters where id = 92731;
  return dated;
end $$;
savepoint before_section_edits;
select is(pg_temp.is_dated_by(change), true, 'the character is dated by ' || case_name)
from (values
  ('a new section', $$ insert into public.character_sections (character_id, title) values (92731, 'New') $$),
  ('a section made private', $$ update public.character_sections set hidden = true where character_id = 92731 and title = 'Story' $$),
  ('a deleted section', $$ delete from public.character_sections where character_id = 92731 and title = 'Secret' $$)
) edits (case_name, change);
select is(pg_temp.is_dated_by('select 1'), false, 'but not by nothing');
rollback to before_section_edits;
select pg_temp.as_user('00000000-0000-0000-0000-00000000f701');
select throws_ok($$ insert into public.character_sections (character_id, title) values (92731, ' ') $$, '23514', null, 'a section has a title');
select throws_ok($$ insert into public.character_sections (character_id, title, content) values (92731, 'X', repeat('x', 20001)) $$,
  '23514', null, 'and at most 20000 characters');
select throws_ok($$ update public.character_sections set character_id = 92732 where character_id = 92731 $$, '42501', null, 'it stays with its character');
select lives_ok($$ insert into public.character_sections (character_id, title) select 92731, 'S' || n from generate_series(1, 18) n $$,
  'a character may have 20 sections');
select throws_ok($$ insert into public.character_sections (character_id, title) values (92731, 'S') $$, '54000', 'too_many_rows', 'but not one more');

-- Other people -----------------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000f702');
select throws_ok($$ select public.save_character('{"name":"Hacked","hidden":false}', 92731) $$, 'P0002', 'character_not_found',
  'someone else saves nothing');
select throws_ok($$ insert into public.character_hidden_dates (character_id, birth) values (92732, pg_temp.d(1)) $$, '42501', null, 'nor a hidden date');
select throws_ok($$ insert into public.character_sections (character_id, title) values (92731, 'X') $$, '42501', null, 'nor a section');
select is_empty($$ update public.character_sections set title = 'X' where character_id = 92731 returning id $$, 'nor edits one');
select is_empty($$ delete from public.character_sections where character_id = 92731 returning id $$, 'nor deletes one');
select throws_ok($$ select public.order_character_sections(92731, array[(select min(id) from public.character_sections where character_id = 92731)]) $$,
  '22023', 'unknown_section', 'nor moves one');
select pg_temp.as_anon();
select throws_ok($$ select public.save_character('{"name":"X","hidden":false}', null, 92701) $$, '42501', null, 'visitors save nothing');
select throws_ok($$ select public.order_character_sections(92731, '{1}') $$, '42501', null, 'nor move a section');
select throws_ok($$ insert into public.character_sections (character_id, title) values (92731, 'X') $$, '42501', null, 'nor add one');

-- Dates follow the calendar ------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000f701');
select lives_ok($$ select public.save_character(jsonb_build_object(
  'name', 'Temple', 'hidden', false, 'calendarId', 92712, 'birth', pg_temp.d(1418, 1, 4)), (select id from added)) $$,
  'a character dated in another calendar');
select lives_ok($$ select public.update_calendar_months(92711,
  '[{"id":92723,"name":"C","days":30},{"id":92721,"name":"A","days":30},{"id":92722,"name":"B","days":30}]', '[]') $$, 'months move');
select is(pg_temp.dates(92731), 'birth 1418/2/4, hidden death 1452/0/19', 'both dates follow their months');
select is(pg_temp.dates(id), 'birth 1418/1/4', 'dates in another calendar stay') from added;
select lives_ok($$ select public.update_calendar_months(92711,
  '[{"id":92721,"name":"A","days":30},{"id":92722,"name":"B","days":30}]', '[]', pg_temp.d(1452)::json) $$, 'a month is deleted');
select is(pg_temp.dates(92731), 'birth 1418/1/4, hidden death 1452/-1/1', 'the date in it keeps its year only');
select lives_ok($$ select public.update_calendar_months(92711,
  '[{"id":92722,"name":"B","days":30},{"id":92721,"name":"A","days":30}]', '[]') $$, 'months move again');
select is(pg_temp.dates(92731), 'birth 1418/0/4, hidden death 1452/-1/1', 'which leaves a year only as it is');

select lives_ok($$ update public.calendars set world_id = 92702 where id = 92712 $$, 'the GM moves a calendar to another world');
select is((select calendar_id from public.characters where id = (select id from added)), null, 'its characters stay, without a calendar');
select lives_ok($$ delete from public.calendars where id = 92711 $$, 'the GM deletes a calendar');
select is((select calendar_id from public.characters where id = 92731), null, 'its characters stay too');
select is(pg_temp.dates(92731), 'birth 1418/0/4, hidden death 1452/-1/1', 'with their dates');

-- Deleting -----------------------------------------------------------------------------------------
select isnt_empty($$ delete from public.characters where id = 92731 returning id $$, 'the GM deletes a character');
select pg_temp.as_admin();
select is_empty($$ select character_id from public.character_sections where character_id = 92731
  union all select character_id from public.character_hidden_dates where character_id = 92731 $$, 'its sections and hidden dates go with it');

select * from finish();
rollback;
