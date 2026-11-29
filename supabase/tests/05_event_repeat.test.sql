-- Repeated events: the `repeat` column and the shape its check enforces.
begin;
select no_plan();

select has_column('public', 'calendar_events', 'repeat', 'events have a repeat rule');
select col_type_is('public', 'calendar_events', 'repeat', 'jsonb', 'the repeat rule is jsonb');
select col_is_null('public', 'calendar_events', 'repeat', 'events do not have to repeat');

insert into public.worlds (id, name, state) values (9801, 'World', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9811, 'Calendar', 9801, '{"day":1,"month":0,"year":1}', 'published');

create function pg_temp.insert_with(repeat text) returns void language plpgsql as $$
begin
  insert into public.calendar_events (title, start_date, calendar_id, repeat)
  values ('Event', '{"day":1,"month":0,"year":1}', 9811, repeat::jsonb);
end $$;

-- Accepted ------------------------------------------------------------------------
select lives_ok($$ select pg_temp.insert_with(null) $$, 'no repeat');
select lives_ok($$ select pg_temp.insert_with('{"unit":"month","every":1}') $$,
  'repeats forever');
select lives_ok($$ select pg_temp.insert_with('{"unit":"day","every":10,"until":{"day":1,"month":0,"year":2}}') $$,
  'repeats until a date');
select lives_ok($$ select pg_temp.insert_with('{"unit":"year","every":1000,"count":1000}') $$,
  'repeats a number of times, at the upper bounds');
select lives_ok($$ select pg_temp.insert_with('{"unit":"day","every":1,"until":null,"count":null}') $$,
  'explicit nulls for the end');

-- Rejected ------------------------------------------------------------------------
select throws_ok(format('select pg_temp.insert_with(%L)', sql), '23514', null, 'rejected: ' || label)
from (values
  ('"monthly"', 'not an object'),
  ('{"every":1}', 'no unit'),
  ('{"unit":"week","every":1}', 'unknown unit'),
  ('{"unit":"day"}', 'no interval'),
  ('{"unit":"day","every":"2"}', 'interval as text'),
  ('{"unit":"day","every":0}', 'interval below 1'),
  ('{"unit":"day","every":1.5}', 'decimal interval'),
  ('{"unit":"day","every":1001}', 'interval above 1000'),
  ('{"unit":"day","every":1,"count":0}', 'count below 1'),
  ('{"unit":"day","every":1,"count":2.5}', 'decimal count'),
  ('{"unit":"day","every":1,"count":"3"}', 'count as text'),
  ('{"unit":"day","every":1,"until":"tomorrow"}', 'end date not an object'),
  ('{"unit":"day","every":1,"until":{"day":1,"month":0}}', 'end date without a year'),
  ('{"unit":"day","every":1,"count":3,"until":{"day":1,"month":0,"year":2}}', 'both a count and an end date')
) as cases(sql, label);

select * from finish();
rollback;
