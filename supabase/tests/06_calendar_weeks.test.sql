-- Calendar weeks: the `weekdays` and `week_start` columns and the shape their check enforces.
begin;
select no_plan();

select has_column('public', 'calendars', 'weekdays', 'calendars have weekdays');
select col_type_is('public', 'calendars', 'weekdays', 'jsonb', 'weekdays are jsonb');
select col_not_null('public', 'calendars', 'weekdays', 'weekdays are never null');
select col_default_is('public', 'calendars', 'weekdays', '[]'::jsonb, 'no weeks by default');
select has_column('public', 'calendars', 'week_start', 'calendars have a start weekday');
select col_type_is('public', 'calendars', 'week_start', 'integer', 'the start weekday is an integer');
select col_not_null('public', 'calendars', 'week_start', 'the start weekday is never null');
select col_default_is('public', 'calendars', 'week_start', 0, 'the start weekday defaults to 0');

insert into public.worlds (id, name, state) values (9802, 'World', 'published');

-- A calendar without weeks given
insert into public.calendars (id, name, world_id, today, state) values
  (9821, 'Calendar', 9802, '{"day":1,"month":0,"year":1}', 'published');
select results_eq(
  $$ select weekdays, week_start from public.calendars where id = 9821 $$,
  $$ values ('[]'::jsonb, 0) $$,
  'a calendar created without weeks has none'
);

create function pg_temp.insert_with(weekdays text, week_start int) returns void language plpgsql as $$
begin
  insert into public.calendars (name, world_id, today, weekdays, week_start)
  values ('Calendar', 9802, '{"day":1,"month":0,"year":1}', weekdays::jsonb, week_start);
end $$;

-- Accepted ------------------------------------------------------------------------
select lives_ok(format('select pg_temp.insert_with(%L, %s)', sql, start), 'accepted: ' || label)
from (values
  ('[]', 0, 'no weeks'),
  ('["Lun","Mar"]', 1, 'a 2-day week, starting on its last day'),
  ('["1","2","3","4","5","6","7","8","9","10","11","12","13","14"]', 13, 'a 14-day week'),
  ('["Lun", "' || repeat('x', 64) || '"]', 0, 'a 64-character name')
) as cases(sql, start, label);

-- Rejected ------------------------------------------------------------------------
select throws_ok(format('select pg_temp.insert_with(%L, %s)', sql, start), '23514', null, 'rejected: ' || label)
from (values
  ('{"0":"Lun"}', 0, 'not an array'),
  ('"Lun"', 0, 'a string'),
  ('["Lun"]', 0, 'a 1-day week'),
  ('["1","2","3","4","5","6","7","8","9","10","11","12","13","14","15"]', 0, 'a 15-day week'),
  ('["Lun",2]', 0, 'a name that is not a string'),
  ('["Lun",null]', 0, 'a null name'),
  ('["Lun",""]', 0, 'an empty name'),
  ('["Lun","  "]', 0, 'a blank name'),
  ('["Lun", "' || repeat('x', 65) || '"]', 0, 'a 65-character name'),
  ('["Lun","Mar"]', 2, 'a start weekday past the week'),
  ('["Lun","Mar"]', -1, 'a negative start weekday'),
  ('[]', 1, 'a start weekday without weeks')
) as cases(sql, start, label);

-- Updates -------------------------------------------------------------------------
select lives_ok(
  $$ update public.calendars set weekdays = '["Lun","Mar","Mer"]', week_start = 2 where id = 9821 $$,
  'weeks can be set on an existing calendar'
);
select throws_ok(
  $$ update public.calendars set weekdays = '["Lun","Mar"]' where id = 9821 $$,
  '23514', null,
  'a week cannot shrink past its start weekday'
);

select * from finish();
rollback;
