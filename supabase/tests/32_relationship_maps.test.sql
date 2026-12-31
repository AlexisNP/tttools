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
  ('00000000-0000-0000-0000-00000000fc01', 'gm-maps@test.local'),
  ('00000000-0000-0000-0000-00000000fc02', 'other-maps@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (95001, 'Public world', '00000000-0000-0000-0000-00000000fc01', 'published'),
  (95002, 'Draft world', '00000000-0000-0000-0000-00000000fc01', 'draft');
insert into public.character_categories (id, name, hidden, world_id) values
  (95011, 'Revolutionaries', false, 95001), (95012, 'Not met yet', true, 95001);
insert into public.characters (id, name, world_id, hidden) values
  (95021, 'Tara', 95001, false), (95022, 'Grise, private', 95001, true), (95023, 'Of the draft world', 95002, false);
insert into public.relationship_maps (world_id, name, hidden) values
  (95001, 'Public', false), (95001, 'Private', true), (95002, 'In a draft world', false);
create function pg_temp.map(wanted text) returns bigint language sql stable security definer as $$
  select id from public.relationship_maps where name = wanted and world_id in (95001, 95002)
$$;
insert into public.relationship_map_items (map_id, character_id, category_id, x, y)
select pg_temp.map(m), c, k, 0, 0 from unnest(array['Public', 'Private']) m,
  (values (95021::bigint, null::bigint), (95022, null), (null, 95011), (null, 95012)) as v(c, k);
insert into public.relationship_map_items (map_id, character_id, x, y) values (pg_temp.map('In a draft world'), 95023, 0, 0);

create function pg_temp.seen() returns text language sql as $$
  select format('maps %s | items %s',
    (select string_agg(name, ', ' order by id) from public.relationship_maps where world_id in (95001, 95002)),
    (select string_agg(coalesce(character_id, category_id) - 95000 || '', ' ' order by id) from public.relationship_map_items
      where map_id in (pg_temp.map('Public'), pg_temp.map('Private'), pg_temp.map('In a draft world'))))
$$;

select pg_temp.as_anon();
select is(pg_temp.seen(), 'maps Public | items 21 11', 'visitors see the public map, without what is private on it');
select throws_ok($$ insert into public.relationship_maps (world_id, name) values (95001, 'x') $$, '42501', null, 'and create none');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fc02');
select is(pg_temp.seen(), 'maps Public | items 21 11', 'other people see the same');
select throws_ok($$ insert into public.relationship_maps (world_id, name) values (95001, 'x') $$, '42501', null, 'create none in the world of another');
select throws_ok($$ select public.save_relationship_map_items(pg_temp.map('Public'), '[]') $$, 'P0002', 'map_not_found', 'and move nothing');

select pg_temp.as_user('00000000-0000-0000-0000-00000000fc01');
select is(pg_temp.seen(), 'maps Public, Private, In a draft world | items 21 22 11 12 21 22 11 12 23', 'the GM sees everything');
select lives_ok($$ select public.save_relationship_map_items(pg_temp.map('Public'),
  '[{"characterId":95021,"x":10.5,"y":-20},{"categoryId":95011,"x":1,"y":2},{"characterId":95023,"x":0,"y":0},{"characterId":999999,"x":0,"y":0}]') $$,
  'the GM saves a map, with characters deleted meanwhile or of another world');
select is((select string_agg(format('%s %s %s', coalesce(character_id, category_id) - 95000, x, y), ', ' order by id)
  from public.relationship_map_items where map_id = pg_temp.map('Public')), '21 10.5 -20, 11 1 2', 'and those are left out');
select throws_ok($$ select public.save_relationship_map_items(pg_temp.map('Public'), '[{"characterId":95021,"x":0,"y":0},{"characterId":95021,"x":1,"y":1}]') $$, '23505', null, 'nobody is twice on a map');
select throws_ok($$ select public.save_relationship_map_items(pg_temp.map('Public'), '[{"characterId":95021,"x":1000000,"y":0}]') $$, '23514', null, 'nor out of reach');
select throws_ok($$ insert into public.relationship_map_items (map_id, character_id, x, y) values (pg_temp.map('Public'), 95023, 0, 0) $$, '42501', null, 'nobody of another world, asked directly');
select throws_ok($$ update public.relationship_maps set world_id = 95002 where id = pg_temp.map('Public') $$, '42501', null, 'a map stays in its world');
select throws_ok($$ insert into public.relationship_maps (world_id, name) values (95001, ' ') $$, '23514', null, 'no blank name');
select throws_ok($$ insert into public.relationship_maps (world_id, name) select 95002, 'x' from generate_series(1, 50) $$, '54000', 'too_many_rows', '50 maps at most');
select is(jsonb_path_query_first(public.export_account(), '$.worlds[*].relationshipMaps[*] ? (@.name == "Public")') -> 'items' -> 0 ->> 'x', '10.5', 'the export holds the maps');

select pg_temp.as_admin();
insert into public.characters (id, name, world_id) select 95100 + n, 'c' || n, 95001 from generate_series(1, 201) n;
select pg_temp.as_user('00000000-0000-0000-0000-00000000fc01');
select throws_ok($$ select public.save_relationship_map_items(pg_temp.map('Public'),
  (select jsonb_agg(jsonb_build_object('characterId', 95100 + n, 'x', n, 'y', 0)) from generate_series(1, 201) n)) $$, '54000', 'too_many_rows', '200 on a map at most');

select pg_temp.as_admin();
insert into public.account_bans (user_id, reasons, note, expires_at) values
  ('00000000-0000-0000-0000-00000000fc01', '{spam}', 'x', now() + interval '1 day');
select pg_temp.as_anon();
select is(pg_temp.seen(), 'maps  | items ', 'a banned GM''s maps are hidden');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fc01');
select throws_ok($$ insert into public.relationship_maps (world_id, name) values (95001, 'x') $$, '42501', null, 'a banned GM creates none');
select throws_ok($$ select public.save_relationship_map_items(pg_temp.map('Private'), '[{"characterId":95021,"x":0,"y":0}]') $$, '42501', null, 'moves nothing');
select lives_ok($$ delete from public.relationship_maps where name = 'Private' and world_id = 95001 $$, 'but may delete');

select pg_temp.as_admin();
delete from public.characters where id = 95021;
select is((select count(*)::int from public.relationship_map_items where character_id = 95021), 0, 'a deleted character leaves the maps');

select * from finish();
rollback;
