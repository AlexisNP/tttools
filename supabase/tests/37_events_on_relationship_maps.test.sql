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
  ('00000000-0000-0000-0000-00000000fb01', 'gm-map-events@test.local'),
  ('00000000-0000-0000-0000-00000000fb02', 'other-map-events@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (98001, 'Havremer', '00000000-0000-0000-0000-00000000fb01', 'published'),
  (98002, 'Elsewhere', '00000000-0000-0000-0000-00000000fb01', 'published');
insert into public.calendars (id, name, world_id, state, today) values
  (98011, 'Tides', 98001, 'published', '{"day":1,"month":0,"year":1}'), (98012, 'Private one', 98001, 'draft', '{"day":1,"month":0,"year":1}'),
  (98013, 'Of elsewhere', 98002, 'published', '{"day":1,"month":0,"year":1}');
insert into public.calendar_event_categories (id, name, color, hidden, calendar_id) values (98021, 'Secret council', 'red', true, 98011);
insert into public.calendar_events (id, title, calendar_id, start_date, hidden, orphaned, category, moderation_hidden_at) values
  (98031, 'Siège de Port-Cendre', 98011, '{"day":18,"month":2,"year":1204}', false, false, null, null),
  (98032, 'Hidden', 98011, '{"day":1,"month":2,"year":1204}', true, false, null, null),
  (98033, 'In a private category', 98011, '{"day":1,"month":3,"year":1204}', false, false, 98021, null),
  (98034, 'In a private calendar', 98012, '{"day":1,"month":2,"year":1204}', false, false, null, null),
  (98035, 'Orphaned', 98011, '{"day":1,"month":-1,"year":1204}', false, true, null, null),
  (98036, 'Hidden by moderators', 98011, '{"day":1,"month":4,"year":1204}', false, false, null, now()),
  (98037, 'Œuvre d''été', 98011, '{"day":9,"month":1,"year":1204}', false, false, null, null),
  (98038, 'Of elsewhere', 98013, '{"day":1,"month":2,"year":1204}', false, false, null, null);
insert into public.characters (id, name, world_id, hidden) values (98041, 'Tobrine', 98001, false), (98042, 'Bailli', 98001, true);
insert into public.relationship_maps (id, world_id, name, hidden) overriding system value values (98051, 98001, 'Map', false);

select pg_temp.as_user('00000000-0000-0000-0000-00000000fb01');
select lives_ok($$ insert into public.character_relationships (character_id, target_event_id, name)
  select 98041, e, 'witness ' || e from generate_series(98031, 98037) e $$, 'the GM links a character to the events of its world');
select lives_ok($$ insert into public.character_relationships (character_id, target_event_id, name, hidden) values (98041, 98031, 'traitor', true), (98042, 98031, 'leader', false) $$, 'in secret too');
select throws_ok($$ insert into public.character_relationships (character_id, target_event_id, name) values (98041, 98038, 'x') $$, '42501', null, 'not to an event of another world');
select throws_ok($$ insert into public.character_relationships (character_id, target_event_id, target_character_id, name) values (98041, 98031, 98042, 'x') $$, '23514', null, 'one target only');
select lives_ok($$ select public.save_relationship_map_items(98051, (
  select jsonb_agg(jsonb_build_object('eventId', e, 'x', 1, 'y', 2)) || '[{"characterId": 98041, "x": 0, "y": 0}]' from generate_series(98031, 98038) e)) $$, 'events go on a map');
select is((select string_agg(coalesce(event_id, character_id)::text, ' ' order by id) from public.relationship_map_items where map_id = 98051),
  '98031 98032 98033 98034 98035 98036 98037 98041', 'without the one of another world');
select throws_ok($$ insert into public.relationship_map_items (map_id, event_id, x, y) values (98051, 98038, 0, 0) $$, '42501', null, 'nor by hand');
select is((select string_agg(id::text, ' ') from public.search_world_events(98001, '', 0, 50)), '98037 98032 98031 98033 98036 98034', 'the search lists by calendar, then date, without orphans or other worlds');
select is((select string_agg(title, ' | ') from public.search_world_events(98001, 'OEUVRE dete', 0, 50)), 'Œuvre d''été', 'it ignores accents, ligatures, spaces and punctuation');
select is((select string_agg(title, ' | ') from public.search_world_events(98001, 'siege de port cendre', 0, 50)), 'Siège de Port-Cendre', 'as the app''s search does');
select is((select count(*) from public.search_world_events(98001, '%', 0, 50))::int, 6, 'a percent sign is no wildcard: punctuation is dropped');
select is((select string_agg(id::text, ' ') from public.search_world_events(98001, '', 2, 2)), '98031 98033', 'page by page');

create function pg_temp.seen() returns text language sql as $$
  select format('relationships %s | items %s',
    (select string_agg(name, ', ' order by id) from public.character_relationships where character_id in (98041, 98042)),
    (select string_agg(coalesce(event_id, character_id)::text, ' ' order by id) from public.relationship_map_items where map_id = 98051))
$$;
select pg_temp.as_anon();
select is(pg_temp.seen(), 'relationships witness 98031, witness 98037 | items 98031 98037 98041', 'visitors see the public events only, and nothing of a hidden link or a private character');
select throws_ok($$ select * from public.search_world_events(98001, '', 0, 50) $$, '42501', null, 'and search nothing');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fb02');
select is(pg_temp.seen(), 'relationships witness 98031, witness 98037 | items 98031 98037 98041', 'other people see the same');
select is_empty($$ select * from public.search_world_events(98001, '', 0, 50) $$, 'and find nothing in the world of another');
select is((select snapshot -> 'relationships' from public.moderation_item('character', 98041)), '[{"name": "witness 98031", "target": "Siège de Port-Cendre"}, {"name": "witness 98037", "target": "Œuvre d''été"}]'::jsonb,
  'a report keeps the titles that the reporter sees');

select pg_temp.as_admin();
insert into public.account_bans (user_id, reasons) values ('00000000-0000-0000-0000-00000000fb01', '{spam}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000fb01');
select throws_ok($$ insert into public.character_relationships (character_id, target_event_id, name) values (98041, 98031, 'x') $$, '42501', null, 'a banned GM adds no link');
select pg_temp.as_anon();
select is(pg_temp.seen(), 'relationships  | items ', 'and nothing of theirs shows');

select pg_temp.as_admin();
delete from public.account_bans where user_id = '00000000-0000-0000-0000-00000000fb01';
delete from public.calendar_events where id = 98031;
select is((select count(*) from public.character_relationships where target_event_id = 98031)::int + (select count(*) from public.relationship_map_items where event_id = 98031)::int, 0, 'a deleted event takes its links and places with it');
insert into public.calendar_events (title, calendar_id, start_date)
  select 'Évènement n° ' || g, 98011, jsonb_build_object('day', g % 28 + 1, 'month', g % 12, 'year', g) from generate_series(1, 5000 - 7) g;
insert into public.calendar_events (title, calendar_id, start_date)
  select 'Évènement n° ' || g, 98012, jsonb_build_object('day', g % 28 + 1, 'month', g % 12, 'year', g) from generate_series(1, 4999) g;
select pg_temp.as_user('00000000-0000-0000-0000-00000000fb01');
select performs_ok($$ select * from public.search_world_events(98001, 'evenement', 0, 50) $$, 1000, 'fast enough on 10,000 events');
select * from finish();
rollback;
