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
  ('00000000-0000-0000-0000-00000000f701', 'gm-cats@test.local'),
  ('00000000-0000-0000-0000-00000000f702', 'other-cats@test.local'),
  ('00000000-0000-0000-0000-00000000f703', 'mod-cats@test.local');
insert into public.worlds (id, name, state, gm_id) values
  (94701, 'World', 'published', '00000000-0000-0000-0000-00000000f701');
insert into public.calendars (id, name, world_id, state, today) values
  (94711, 'Tides', 94701, 'published', '{"day":1,"month":0,"year":1}'),
  (94712, 'Elsewhere', 94701, 'published', '{"day":1,"month":0,"year":1}');
insert into public.calendar_event_categories (id, name, hidden, calendar_id) values
  (94721, 'Feast', false, 94711), (94722, 'War', false, 94711), (94723, 'Plot', false, 94711),
  (94724, 'Notes', true, 94711), (94725, 'Far', false, 94712), (94726, 'Arson', false, 94711);

create function pg_temp.cats(event bigint) returns text language sql as $$
  select coalesce((select c.name from public.calendar_event_categories c where c.id = e.category), '-') || '|' || coalesce((
    select string_agg(c.name || case when l.secret then '*' else '' end, ',' order by c.name)
    from public.calendar_event_categories_links l
    join public.calendar_event_categories c on c.id = l.calendar_event_category_id where l.calendar_event_id = e.id
  ), '') from public.calendar_events e where e.id = event
$$;
create function pg_temp.save(categories text, secrets text default '[]', event bigint default null) returns bigint language sql as $$
  select public.save_calendar_event(94711, jsonb_build_object('title', 'Raid', 'startDate', '{"day":1,"month":0,"year":1}'::jsonb,
    'categoryIds', categories::jsonb, 'secretCategoryIds', secrets::jsonb), event)
$$;
create temp table made (name text, id bigint);
grant all on made to authenticated, anon;

select pg_temp.as_user('00000000-0000-0000-0000-00000000f701');
insert into made values ('raid', pg_temp.save('[94723,94722,94721]', '[94723]'));
insert into made values ('secret', pg_temp.save('[94723]', '[94723]'));
insert into made values ('notes', pg_temp.save('[94721,94724]'));
insert into made values ('masked', pg_temp.save('[94721,94724]', '[94724]'));
insert into made values ('plain', pg_temp.save('[]'));
select is(pg_temp.cats((select id from made where name = 'raid')), 'War|Feast,Plot*', 'the first shown category is the main one');
select is(pg_temp.cats((select id from made where name = 'secret')), '-|Plot*', 'a secret category is never the main one');
select throws_ok($$ select pg_temp.save('[94725]') $$, '22023', 'unknown_category', 'another calendar''s category is refused');
select throws_ok($$ select public.save_calendar_event(94712, '{"title":"x","startDate":{"day":1,"month":0,"year":1}}',
  (select id from made where name = 'raid')) $$, '22023', 'unknown_event', 'so is another calendar''s event');
select lives_ok($$ select public.save_calendar_event(94711, '{"title":"Raid","startDate":{"day":2,"month":0,"year":1}}',
  (select id from made where name = 'raid')) $$, 'an event is saved without its categories');
select is(pg_temp.cats((select id from made where name = 'raid')), 'War|Feast,Plot*', 'and keeps them');

select pg_temp.as_anon();
select is(pg_temp.cats((select id from made where name = 'raid')), 'War|Feast', 'a visitor sees the event without its secret category');
select is((select count(*)::int from public.calendar_event_categories_links where secret), 0, 'no secret link');
select is(pg_temp.cats((select id from made where name = 'secret')), '-|', 'nor a mark on an event whose only category is secret');
select is((select count(*)::int from public.calendar_events where id = (select id from made where name = 'notes')), 0,
  'an event with a private category among others is private');
select is((select count(*)::int from public.calendar_event_categories_links
  where calendar_event_id = (select id from made where name = 'notes')), 0, 'and so are its links');
select is(pg_temp.cats((select id from made where name = 'masked')), 'Feast|',
  'an event whose private category is secret stays visible, without it');
select is((select count(*)::int from public.calendar_event_categories where id = 94723), 0,
  'a category secret on all its events is not named');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f702');
select is((select count(*)::int from public.calendar_event_categories_links where secret), 0, 'another account sees no secret link');
select throws_ok($$ insert into public.calendar_event_categories_links values ((select id from made where name = 'plain'), 94721) $$,
  '42501', null, 'and adds no category');
select pg_temp.as_user('00000000-0000-0000-0000-00000000f703', 'moderator');
select is((select count(*)::int from public.calendar_event_categories_links where secret), 0, 'a moderator sees no secret link');
select is((select count(*)::int from public.calendar_events where id = (select id from made where name = 'notes')), 0,
  'nor the private event');

select pg_temp.as_user('00000000-0000-0000-0000-00000000f701');
select lives_ok(format($$ select public.update_calendar_events(94711, array(select id from made where name in ('raid','plain','secret')),
  '{"addCategoryIds":[94723,94726]}') $$), 'categories are added to several events');
select is(pg_temp.cats((select id from made where name = 'raid')), 'War|Arson,Feast,Plot*', 'the main one stays, and so does the secret');
select is(pg_temp.cats((select id from made where name = 'plain')), 'Arson|Plot', 'an event without one gets a main one');
select is(pg_temp.cats((select id from made where name = 'secret')), 'Arson|Plot*', 'a secret category is not made public');
select lives_ok($$ select public.update_calendar_events(94711, array(select id from made where name = 'raid'),
  '{"removeCategoryIds":[94722],"addCategoryIds":[]}') $$, 'the main one is removed');
select is(pg_temp.cats((select id from made where name = 'raid')), 'Arson|Feast,Plot*', 'the next shown one takes its place');
select lives_ok($$ select public.update_calendar_events(94711, array(select id from made where name = 'raid'), '{"category":94721}') $$,
  'the version already online still sets one category');
select is(pg_temp.cats((select id from made where name = 'raid')), 'Feast|Plot*', 'without listing it twice');
select lives_ok($$ delete from public.calendar_event_categories where id = 94721 $$, 'a category can be deleted');
select is(pg_temp.cats((select id from made where name = 'raid')), '-|Plot*', 'its events keep the others');

select pg_temp.as_admin();
insert into public.calendar_event_categories (id, name, calendar_id) select 94750 + n, 'Extra ' || n, 94711 from generate_series(1, 11) n;
select pg_temp.as_user('00000000-0000-0000-0000-00000000f701');
select lives_ok($$ select pg_temp.save((select jsonb_agg(94750 + n) from generate_series(1, 10) n)::text) $$, 'ten categories fit');
select throws_ok($$ select pg_temp.save((select jsonb_agg(94750 + n) from generate_series(1, 11) n)::text) $$, null, null, 'eleven do not');
select * from finish();
rollback;
