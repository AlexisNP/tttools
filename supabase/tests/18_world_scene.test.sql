-- World landscapes: the column, its default and its check, and who may change it.
-- Runs in a transaction rolled back at the end (see 00_schema.test.sql).
begin;
select no_plan();

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000c801', 'gm@test.local'),
  ('00000000-0000-0000-0000-00000000c802', 'other@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9801, 'GM world', '00000000-0000-0000-0000-00000000c801', 'published');

select has_column('public', 'worlds', 'scene', 'worlds have a landscape');
select col_type_is('public', 'worlds', 'scene', 'text', 'the landscape is text');
select col_not_null('public', 'worlds', 'scene', 'a world always has a landscape');
select results_eq(
  $$ select scene from public.worlds where id = 9801 $$,
  array['pines'], 'a new world has the pines');

select lives_ok(
  format($$ update public.worlds set scene = %L where id = 9801 $$, scene),
  format('a world may have the landscape "%s"', scene))
from unnest(array['pines', 'moon', 'stones', 'tide', 'dunes', 'camp', 'town']) as scene;
select throws_ok(
  $$ update public.worlds set scene = 'volcano' where id = 9801 $$,
  '23514', null, 'an unknown landscape is refused');
select throws_ok(
  $$ update public.worlds set scene = null where id = 9801 $$,
  '23502', null, 'a landscape cannot be removed');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000c802", "role": "authenticated"}', true);
set local role authenticated;
select results_eq(
  $$ with u as (update public.worlds set scene = 'moon' where id = 9801 returning 1) select count(*)::int from u $$,
  array[0], 'other users cannot change the landscape of the GM''s world');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000c801", "role": "authenticated"}', true);
select results_eq(
  $$ with u as (update public.worlds set scene = 'moon' where id = 9801 returning 1) select count(*)::int from u $$,
  array[1], 'the GM can change the landscape of their world');

reset role;
select * from finish();
rollback;
