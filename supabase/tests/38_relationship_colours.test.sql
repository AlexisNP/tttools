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
  ('00000000-0000-0000-0000-00000000fd01', 'gm-colour@test.local'),
  ('00000000-0000-0000-0000-00000000fd02', 'other-colour@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (97001, 'Coloured', '00000000-0000-0000-0000-00000000fd01', 'published');
insert into public.characters (id, name, world_id, hidden) values
  (97031, 'Ilse', 97001, false), (97032, 'Mira', 97001, false);

select pg_temp.as_user('00000000-0000-0000-0000-00000000fd01');
select lives_ok($$ insert into public.character_relationships (character_id, target_character_id, name) values (97031, 97032, 'sister') $$,
  'the version online, which sends no colour, still saves');
select is((select color::text from public.character_relationships where character_id = 97031), null, 'no colour at first');
select lives_ok($$ insert into public.character_relationships (character_id, target_character_id, name, hidden, color) values (97032, 97031, 'rival', true, 'red') $$, 'a colour is saved');
select lives_ok($$ update public.character_relationships set color = 'sky' where character_id = 97031 $$, 'and changed');
select throws_ok($$ update public.character_relationships set color = 'plaid' where character_id = 97031 $$, '22P02', null, 'only one of the app''s colours');
select lives_ok($$ select public.import_characters(97001, '[]', jsonb_build_array(
  pg_temp.sent('{"name": "A", "relationships": [{"name": "friend", "hidden": false, "characterId": 97031, "color": "green"}]}'),
  pg_temp.sent('{"name": "B", "relationships": [{"name": "foe", "hidden": false, "characterId": 97031}]}'))) $$, 'imports with and without a colour');
select results_eq($$ select r.name, r.color::text from public.character_relationships r join public.characters c on c.id = r.character_id where c.name in ('A', 'B') order by r.name $$,
  $$ values ('foe', null), ('friend', 'green') $$, 'the import keeps the colour');
select is((select c -> 'relationships' -> 0 ->> 'color' from jsonb_array_elements(public.export_account() -> 'worlds') w, jsonb_array_elements(w -> 'characters') c
  where (c ->> 'id')::int = 97031), 'sky', 'the account export holds the colour without a change');

select pg_temp.as_user('00000000-0000-0000-0000-00000000fd02');
update public.character_relationships set color = 'black' where character_id = 97031;
select pg_temp.as_anon();
select is((select string_agg(name || ':' || coalesce(color::text, '-'), ' ' order by name) from public.character_relationships where character_id in (97031, 97032)), 'sister:sky',
  'visitors read the colour of what they see, and nobody else changes it');

select * from finish();
rollback;
