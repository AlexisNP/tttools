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
  ('00000000-0000-0000-0000-00000000fb01', 'gm-relationships@test.local'),
  ('00000000-0000-0000-0000-00000000fb02', 'other-relationships@test.local'),
  ('00000000-0000-0000-0000-00000000fb03', 'moderator-relationships@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (94001, 'Public world', '00000000-0000-0000-0000-00000000fb01', 'published'),
  (94002, 'Second world', '00000000-0000-0000-0000-00000000fb01', 'published'),
  (94003, 'World of another', '00000000-0000-0000-0000-00000000fb02', 'published');
insert into public.character_categories (id, name, hidden, world_id) values
  (94011, 'Revolutionaries', false, 94001),
  (94012, 'Not met yet', true, 94001),
  (94013, 'All secret', false, 94001),
  (94014, 'Elsewhere', false, 94002);
insert into public.characters (id, name, world_id, hidden) values
  (94021, 'Tara', 94001, false),
  (94022, 'Mira', 94001, false),
  (94023, 'Grise, private', 94001, true),
  (94024, 'Tobin, in a private category', 94001, false),
  (94025, 'Joss, secret member', 94001, false),
  (94026, 'Of the second world', 94002, false),
  (94027, 'Of another person', 94003, false);
insert into public.character_categories_links (character_id, character_category_id, secret) values
  (94022, 94011, false), (94024, 94012, false), (94025, 94013, true);
insert into public.character_relationships (character_id, target_character_id, target_category_id, name, hidden) values
  (94021, 94022, null, 'sister', false),
  (94021, 94022, null, 'spy', true),
  (94021, 94023, null, 'mentor', false),
  (94021, 94024, null, 'rival', false),
  (94021, null, 94011, 'sympathiser', false),
  (94021, null, 94012, 'founder', false),
  (94021, null, 94013, 'enemy', false),
  (94023, 94021, null, 'pupil', false);

create function pg_temp.seen() returns text language sql as $$
  select string_agg(character_id - 94020 || ' ' || name, ', ' order by id)
  from public.character_relationships where character_id between 94021 and 94027
$$;

select pg_temp.as_anon();
select is(pg_temp.seen(), '1 sister, 1 sympathiser',
  'visitors see no hidden relationship, and none from or to what they cannot see');
select is_empty($$ select 1 from public.character_relationships where hidden $$, 'even when they ask for the hidden ones');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94021, 94022, 'x') $$, '42501', null, 'and add none');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fb02');
select is(pg_temp.seen(), '1 sister, 1 sympathiser', 'other people see the same');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94021, 94022, 'x') $$, '42501', null, 'cannot add one to a character of another GM');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94027, 94022, 'x') $$, '42501', null, 'nor from their own character to it');
update public.character_relationships set name = 'changed' where character_id = 94021;
delete from public.character_relationships where character_id = 94021;

select pg_temp.as_user('00000000-0000-0000-0000-00000000fb01');
select is(pg_temp.seen(), '1 sister, 1 spy, 1 mentor, 1 rival, 1 sympathiser, 1 founder, 1 enemy, 3 pupil',
  'the GM sees everything, and other people changed nothing');
select lives_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94022, 94021, 'brother') $$, 'the GM writes the other side as a relationship of its own');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94021, 94026, 'x') $$, '42501', null, 'no target in another world, a character');
select throws_ok($$ insert into public.character_relationships (character_id, target_category_id, name) values (94021, 94014, 'x') $$, '42501', null, 'or a category');
select throws_ok($$ update public.character_relationships set target_character_id = 94026 where character_id = 94021 and name = 'sister' $$, '42501', null, 'nor by an update');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94021, 94021, 'x') $$, '23514', null, 'none to oneself');
select throws_ok($$ insert into public.character_relationships (character_id, name) values (94021, 'x') $$, '23514', null, 'none to nobody');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, target_category_id, name) values (94021, 94022, 94011, 'x') $$, '23514', null, 'none to both at once');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94021, 94022, E' \n ') $$, '23514', null, 'no blank name');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94021, 94022, repeat('x', 81)) $$, '23514', null, 'no name over 80 characters');
select throws_ok($$ update public.character_relationships set character_id = 94022 where character_id = 94021 $$, '42501', null, 'the character it belongs to never changes');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) select 94022, 94021, 'x' from generate_series(1, 50) $$, '54000', 'too_many_rows', '50 at most');
select is(jsonb_array_length(jsonb_path_query_first(public.export_account(), '$.worlds[*].characters[*] ? (@.id == 94021)') -> 'relationships'), 7, 'the export holds them all');

select pg_temp.as_admin();
insert into public.characters (id, name, world_id, hidden, updated_at) values (94028, 'Untouched', 94001, true, '2020-01-01');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fb01');
insert into public.character_relationships (character_id, target_character_id, name) values (94028, 94021, 'x');
select isnt((select updated_at from public.characters where id = 94028), '2020-01-01'::timestamptz, 'a change counts as an edit of the character');
update public.character_relationships set name = 'half-sister' where character_id = 94021 and name = 'sister';

select pg_temp.as_user('00000000-0000-0000-0000-00000000fb02');
insert into public.content_reports (target, target_id, reason, reporter_id) values
  ('character', 94021, 'spam', '00000000-0000-0000-0000-00000000fb02');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fb03', 'moderator');
select is((select snapshot -> 'relationships' from public.content_reports where target_id = 94021),
  '[{"name": "half-sister", "target": "Mira"}, {"name": "sympathiser", "target": "Revolutionaries"}]'::jsonb,
  'a report keeps what the reporter saw');
select ok(not exists (select 1 from public.character_relationships where hidden and character_id between 94021 and 94027), 'moderators see no hidden one');

select pg_temp.as_admin();
insert into public.account_bans (user_id, reasons, note, expires_at) values
  ('00000000-0000-0000-0000-00000000fb01', '{spam}', 'x', now() + interval '1 day');
select pg_temp.as_anon();
select is(pg_temp.seen(), null, 'a banned GM''s relationships are hidden');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fb01');
select throws_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (94022, 94021, 'x') $$, '42501', null, 'a banned GM adds none');
select lives_ok($$ delete from public.character_relationships where character_id = 94022 $$, 'but may delete');

select pg_temp.as_admin();
delete from public.characters where id = 94022;
delete from public.character_categories where id = 94011;
select is((select count(*)::int from public.character_relationships where name in ('half-sister', 'spy', 'sympathiser')), 0,
  'a relationship goes with its target');

select * from finish();
rollback;
