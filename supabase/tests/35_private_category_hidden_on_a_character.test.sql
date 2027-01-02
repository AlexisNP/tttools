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
  ('00000000-0000-0000-0000-00000000f801', 'gm-private@test.local'),
  ('00000000-0000-0000-0000-00000000f802', 'other-private@test.local'),
  ('00000000-0000-0000-0000-00000000f803', 'mod-private@test.local');
insert into public.worlds (id, name, state, gm_id) values
  (94801, 'World', 'published', '00000000-0000-0000-0000-00000000f801');
insert into public.character_categories (id, name, hidden, world_id) values
  (94811, 'Merchants', false, 94801), (94812, 'Super traitors', true, 94801);
insert into public.characters (id, name, world_id, hidden) values
  (94821, 'Traitor, in secret', 94801, false), (94822, 'Traitor, private', 94801, false),
  (94823, 'Traitor in secret, and hidden', 94801, true);
insert into public.character_categories_links (character_id, character_category_id, secret) values
  (94821, 94811, false), (94821, 94812, true), (94822, 94811, false), (94822, 94812, false), (94823, 94812, true);

create function pg_temp.seen() returns text language sql as $$
  select format('characters %s | links %s | categories %s',
    (select string_agg(id - 94820 || '', ' ' order by id) from public.characters where world_id = 94801),
    (select string_agg(character_id - 94820 || ':' || character_category_id - 94810, ' ' order by character_id, character_category_id)
      from public.character_categories_links where character_id between 94821 and 94823),
    (select string_agg(id - 94810 || '', ' ' order by id) from public.character_categories where world_id = 94801))
$$;

select pg_temp.as_anon();
select is(pg_temp.seen(), 'characters 1 | links 1:1 | categories 1',
  'a private category hidden on a character leaves the character visible, without it');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f802');
select is(pg_temp.seen(), 'characters 1 | links 1:1 | categories 1', 'other people see the same');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f801');
select is(pg_temp.seen(), 'characters 1 2 3 | links 1:1 1:2 2:1 2:2 3:2 | categories 1 2', 'the GM sees everything');
select pg_temp.as_admin();
insert into public.content_reports (target, target_id, reason, reporter_id, world_id, owner_id)
  select 'character', id, 'spam', '00000000-0000-0000-0000-00000000f802', 94801, '00000000-0000-0000-0000-00000000f801'
  from public.characters where id in (94821, 94822);
select pg_temp.as_user('00000000-0000-0000-0000-00000000f803', 'moderator');
select is(pg_temp.seen(), 'characters 1 2 | links 1:1 2:1 2:2 | categories 1', 'moderators learn nothing of the hidden link');
select is((select jsonb_object_agg(c.id - 94820, c.has_private_category) from public.characters c where c.id in (94821, 94822)),
  '{"1": false, "2": true}', 'and read which character is private');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f801');
select lives_ok($$ select public.save_character('{"name":"T","hidden":false,"categoryIds":[94812],"secretCategoryIds":[]}', 94821) $$, 'the GM opens the eye');
select pg_temp.as_anon();
select is((select count(*)::int from public.characters where world_id = 94801), 0, 'and the character is private again');

select * from finish();
rollback;
