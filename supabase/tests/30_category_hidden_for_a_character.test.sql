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
  ('00000000-0000-0000-0000-00000000fa01', 'gm-secret-links@test.local'),
  ('00000000-0000-0000-0000-00000000fa02', 'other-secret-links@test.local'),
  ('00000000-0000-0000-0000-00000000fa03', 'moderator-secret-links@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (93001, 'Public world', '00000000-0000-0000-0000-00000000fa01', 'published');
insert into public.character_categories (id, name, hidden, world_id) values
  (93011, 'Merchants', false, 93001),
  (93012, 'Revolutionaries', false, 93001),
  (93013, 'Not met yet', true, 93001);
insert into public.characters (id, name, world_id, hidden) values
  (93021, 'Mira, revolutionary', 93001, false),
  (93022, 'Joss, merchant and secret revolutionary', 93001, false),
  (93023, 'Tobin, not met yet, secretly', 93001, false),
  (93024, 'Grise, private revolutionary', 93001, true);
insert into public.character_categories_links (character_id, character_category_id, secret) values
  (93021, 93012, false), (93022, 93011, false), (93022, 93012, true), (93023, 93013, true), (93024, 93012, true);

create function pg_temp.seen() returns text language sql as $$
  select format('characters %s | links %s',
    (select string_agg(id - 93020 || '', ' ' order by id) from public.characters where world_id = 93001),
    (select string_agg(character_id - 93020 || ':' || character_category_id - 93010, ' ' order by character_id, character_category_id)
      from public.character_categories_links where character_id between 93021 and 93024))
$$;
create function pg_temp.links(target bigint) returns text language sql as $$
  select string_agg(character_category_id - 93010 || case when secret then ' secret' else '' end, ', ' order by character_category_id)
  from public.character_categories_links where character_id = target
$$;

select pg_temp.as_anon();
select is(pg_temp.seen(), 'characters 1 2 | links 1:2 2:1',
  'visitors see that one is a revolutionary, and nothing of it about the one who is secretly');
select is_empty($$ select 1 from public.character_categories_links where secret $$, 'even when they ask for the secret ones');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa02');
select is(pg_temp.seen(), 'characters 1 2 | links 1:2 2:1', 'other people see the same');
select throws_ok($$ insert into public.character_categories_links (character_id, character_category_id, secret) values (93021, 93011, true) $$, '42501', null,
  'and add no secret category');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa01');
select is(pg_temp.seen(), 'characters 1 2 3 4 | links 1:2 2:1 2:2 3:3 4:2', 'the GM sees everything');

select lives_ok($$ select public.save_character('{"name":"Joss","hidden":false,"categoryIds":[93011,93012]}', 93022) $$, 'a save that says nothing of secrets');
select is(pg_temp.links(93022), '1, 2 secret', 'keeps them');
select lives_ok($$ select public.save_character('{"name":"Joss","hidden":false,"categoryIds":[93011,93012],"secretCategoryIds":[93011]}', 93022) $$, 'a save that swaps them');
select is(pg_temp.links(93022), '1 secret, 2', 'does');
select lives_ok($$ select public.save_character('{"name":"Joss","hidden":false,"categoryIds":[93011,93012],"secretCategoryIds":[]}', 93022) $$, 'a save with none');
select is(pg_temp.links(93022), '1, 2', 'shows them all');
select lives_ok($$ select public.save_character('{"name":"Joss","hidden":false,"categoryIds":[93012],"secretCategoryIds":[93012,93011]}', 93022) $$, 'a secret one that is not given');
select is(pg_temp.links(93022), '2 secret', 'is ignored');
select lives_ok($$ select public.update_characters(93001, '{93021,93022}', '{"addCategoryIds":[93011,93012]}') $$, 'adding to several');
select is(pg_temp.links(93021) || ' / ' || pg_temp.links(93022), '1, 2 / 1, 2 secret', 'adds shown ones, and keeps a secret one secret');
create temp table added as select public.save_character('{"name":"New","hidden":false,"categoryIds":[93011,93012],"secretCategoryIds":[93012]}', null, 93001) as id;
select is(pg_temp.links((select id from added)), '1, 2 secret', 'a new character may have one');
select is(jsonb_path_query_first(public.export_account(), '$.worlds[*].characters[*] ? (@.id == 93022)') -> 'secretCategories', '[93012]', 'the export holds them');

select pg_temp.as_admin();
insert into public.content_reports (target, target_id, reason, reporter_id, world_id, owner_id)
  select 'character', id, 'spam', '00000000-0000-0000-0000-00000000fa02', 93001, '00000000-0000-0000-0000-00000000fa01'
  from public.characters where id in (93022, 93023);
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa03', 'moderator');
select is(pg_temp.links(93022), '1', 'moderators do not see a secret category');
select is(pg_temp.links(93023), '3 secret', 'but still know that a private one hides a character');

select pg_temp.as_admin();
insert into public.worlds (id, name, gm_id, state) values
  (93002, 'World of names', '00000000-0000-0000-0000-00000000fa01', 'published');
insert into public.character_categories (id, name, world_id) values
  (93015, 'Empty', 93002), (93016, 'All secret', 93002), (93017, 'Mixed', 93002);
insert into public.characters (id, name, world_id, hidden) values
  (93025, 'A', 93002, false), (93026, 'B', 93002, false);
insert into public.character_categories_links (character_id, character_category_id, secret) values
  (93025, 93016, true), (93025, 93017, true), (93026, 93017, false);
create function pg_temp.names() returns text language sql as $$
  select string_agg(name, ', ' order by id) from public.character_categories where world_id = 93002
$$;
select pg_temp.as_anon();
select is(pg_temp.names(), 'Empty, Mixed', 'visitors do not read the name of a category that is only secret');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa02');
select is(pg_temp.names(), 'Empty, Mixed', 'nor do other people');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa01');
select is(pg_temp.names(), 'Empty, All secret, Mixed', 'the GM reads them all');

select pg_temp.as_admin();
insert into public.character_categories (id, name, hidden, world_id) values (93018, 'Private', true, 93002);
insert into public.characters (id, name, world_id, hidden) values (93027, 'C', 93002, false);
insert into public.character_categories_links (character_id, character_category_id, secret) values
  (93027, 93018, false), (93027, 93017, true);
insert into public.content_reports (target, target_id, reason, reporter_id, world_id, owner_id) values
  ('character', 93027, 'spam', '00000000-0000-0000-0000-00000000fa02', 93002, '00000000-0000-0000-0000-00000000fa01');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa03', 'moderator');
select is(pg_temp.links(93027), '8', 'a private category does not show moderators the secret ones beside it');

select pg_temp.as_admin();
insert into public.worlds (id, name, gm_id, state) values
  (93003, 'World of the unseen', '00000000-0000-0000-0000-00000000fa01', 'published');
insert into public.character_categories (id, name, hidden, world_id) values
  (93031, 'Secret and unseen', false, 93003), (93032, 'Secret and private', false, 93003),
  (93033, 'Unseen', false, 93003), (93034, 'Private', true, 93003), (93035, 'Moderated', false, 93003);
insert into public.characters (id, name, world_id, hidden, moderation_hidden_at) values
  (93041, 'Seen', 93003, false, null), (93042, 'Hidden', 93003, true, null),
  (93043, 'In a private category', 93003, false, null), (93044, 'Hidden by a moderator', 93003, false, now());
insert into public.character_categories_links (character_id, character_category_id, secret) values
  (93041, 93031, true), (93042, 93031, false), (93041, 93032, true), (93043, 93032, false), (93043, 93034, false),
  (93042, 93033, false), (93044, 93035, false);
create function pg_temp.unseen_names() returns text language sql as $$
  select string_agg(name, ', ' order by id) from public.character_categories where world_id = 93003
$$;
select pg_temp.as_anon();
select is(pg_temp.unseen_names(), 'Moderated', 'visitors do not read the name of a category whose open characters are all private');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa02');
select is(pg_temp.unseen_names(), 'Moderated', 'nor do other people');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa03', 'moderator');
select is(pg_temp.unseen_names(), 'Secret and unseen, Secret and private, Unseen, Moderated',
  'moderators still read those of the characters reported to them, but no private one');
select is(pg_temp.names(), 'Empty, Mixed', 'nor one that is only secret');
select pg_temp.as_admin();
update public.characters set hidden = false where id = 93042;
select pg_temp.as_anon();
select is(pg_temp.unseen_names(), 'Secret and unseen, Unseen, Moderated', 'a name shows once one of its open characters does');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fa01');
select is(pg_temp.unseen_names(), 'Secret and unseen, Secret and private, Unseen, Private, Moderated', 'the GM reads them all');

select * from finish();
rollback;
