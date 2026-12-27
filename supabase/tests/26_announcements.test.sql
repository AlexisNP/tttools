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
  ('00000000-0000-0000-0000-00000000d001', 'admin@test.local'),
  ('00000000-0000-0000-0000-00000000d002', 'moderator@test.local');
delete from public.announcements;

select pg_temp.as_user('00000000-0000-0000-0000-00000000d001', 'admin');
select is((public.publish_announcement('<p>Un</p>', '<p>One</p>', 3)).text_en, '<p>One</p>', 'an admin publishes');
select is((select ends_at - published_at from public.announcements), interval '3 hours', 'for the time chosen');
select pg_temp.as_admin();
create temp table first_one as select id from public.announcements;
grant select on first_one to anon, authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000d001', 'admin');
select is((public.publish_announcement('<p>Deux</p>', '<p>Two</p>')).ends_at, null, 'or without an end');
select results_eq('select text_fr from public.announcements', array['<p>Deux</p>'], 'the new one replaces the old one');
select ok((select a.id > f.id from public.announcements a, first_one f), 'under another number');
select throws_ok(q, code, null, 'refused: ' || left(q, 90)) from (values
  ($$ select public.publish_announcement('', '<p>One</p>') $$, '23514'),
  ($$ select public.publish_announcement('<p>Un</p>', repeat('a', 4001)) $$, '23514'),
  ($$ select public.publish_announcement('<p>Un</p>', null) $$, '23502'),
  ($$ select public.publish_announcement('<p>Un</p>', '<p>One</p>', 0) $$, '42501'),
  ($$ insert into public.announcements (text_fr, text_en) values ('a', 'b') $$, '23505'),
  ($$ insert into public.announcements (text_fr, text_en, published_at) values ('a', 'b', now()) $$, '42501'),
  ($$ update public.announcements set text_fr = 'a' $$, '42501')
) t(q, code);
select results_eq('select text_fr from public.announcements', array['<p>Deux</p>'], 'a refused one leaves the current one');

select pg_temp.as_anon();
select results_eq('select text_en from public.announcements', array['<p>Two</p>'], 'visitors read it');
select throws_ok(q, '42501', null, 'visitors: ' || q) from unnest(array[
  $$ select public.publish_announcement('a', 'b') $$,
  $$ insert into public.announcements (text_fr, text_en) values ('a', 'b') $$,
  $$ delete from public.announcements where true $$
]) q;

select pg_temp.as_user('00000000-0000-0000-0000-00000000d002', 'moderator');
select throws_ok($$ select public.publish_announcement('a', 'b') $$, '42501', 'admins_only', 'a moderator cannot publish');
delete from public.announcements where true;
select isnt_empty('select id from public.announcements', 'and removes nothing');
select pg_temp.as_user('00000000-0000-0000-0000-00000000d002');
select throws_ok($$ select public.publish_announcement('a', 'b') $$, '42501', 'admins_only', 'nor can other people');
delete from public.announcements where true;
select isnt_empty('select id from public.announcements', 'who remove nothing either');

select pg_temp.as_user('00000000-0000-0000-0000-00000000d001', 'admin');
select results_eq($$ with d as (delete from public.announcements where id = (select id from first_one) returning 1) select count(*)::int from d $$,
  array[0], 'an old number removes nothing');
select results_eq($$ with d as (delete from public.announcements where id > 0 returning 1) select count(*)::int from d $$,
  array[1], 'an admin removes the current one');
select throws_ok($$ insert into public.announcements (text_fr, text_en, ends_at) values ('a', 'b', '2000-01-01') $$,
  '23514', null, 'an end is after the start');

select pg_temp.as_admin();
insert into public.announcements (text_fr, text_en, published_at, ends_at)
  values ('Passé', 'Over', now() - interval '2 hours', now() - interval '1 hour');
select pg_temp.as_anon();
select is_empty('select id from public.announcements', 'visitors do not read one that is over');
select pg_temp.as_user('00000000-0000-0000-0000-00000000d001', 'admin');
select is_empty('select id from public.announcements', 'nor do admins');
select lives_ok($$ select public.publish_announcement('<p>Trois</p>', '<p>Three</p>', 1) $$, 'and a new one replaces it');
select pg_temp.as_admin();
select results_eq('select count(*)::int from public.announcements', array[1], 'there is never more than one');

delete from public.announcements;
insert into public.account_bans (user_id, reasons) values
  ('00000000-0000-0000-0000-00000000d001', array['spam']::public.report_reason[]);
select pg_temp.as_user('00000000-0000-0000-0000-00000000d001', 'admin');
select throws_ok($$ select public.publish_announcement('a', 'b') $$, '42501', null, 'a banned admin publishes nothing');
select pg_temp.as_admin();

select * from finish();
rollback;
