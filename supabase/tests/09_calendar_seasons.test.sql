-- Seasons: the `seasons` column on calendars, the shape its check enforces (start days and colours
-- included), and
-- update_calendar_months replacing them (or leaving them alone).
begin;
select no_plan();

select has_column('public', 'calendars', 'seasons', 'calendars have seasons');
select col_type_is('public', 'calendars', 'seasons', 'jsonb', 'seasons are jsonb');
select col_not_null('public', 'calendars', 'seasons', 'seasons are never null');
select col_default_is('public', 'calendars', 'seasons', '[]'::jsonb, 'no seasons by default');

create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000c001', 'gm-seasons@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9805, 'World', '00000000-0000-0000-0000-00000000c001', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9871, 'Calendar', 9805, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_months (id, name, days, position, calendar_id) values
  (9881, 'Primo', 30, 0, 9871),
  (9882, 'Secundo', 30, 1, 9871),
  (9883, 'Tertio', 30, 2, 9871);

select results_eq(
  $$ select seasons from public.calendars where id = 9871 $$,
  $$ values ('[]'::jsonb) $$,
  'a calendar created without seasons has none'
);

create function pg_temp.insert_seasons(seasons text) returns void language plpgsql as $$
begin
  insert into public.calendars (name, world_id, today, seasons)
  values ('Calendar', 9805, '{"day":1,"month":0,"year":1}', seasons::jsonb);
end $$;

-- Shape --------------------------------------------------------------------------------
select lives_ok(format('select pg_temp.insert_seasons(%L)', sql), 'accepted: ' || label)
from (values
  ('[]', 'no seasons'),
  ('[{"name":"Hiver","month":9},{"name":"Été","month":4}]', 'seasons in any order'),
  ('[{"name":"Saison","month":2.0}]', 'a whole month written with a decimal point'),
  ('[{"name":"' || repeat('x', 64) || '","month":0}]', 'a 64-character name'),
  ('[{"name":"Hiver","month":0,"color":"sky"},{"name":"Été","month":4}]', 'a colour on some seasons only'),
  ('[{"name":"Nuit","month":0,"color":"black"},{"name":"Jour","month":1,"color":"white"}]', 'black and white'),
  ('[' || (select string_agg(format('{"name":"S%s","month":%s}', i, i), ',') from generate_series(0, 11) as i) || ']', '12 seasons'),
  ('[{"name":"Hiver","month":9,"day":21},{"name":"Été","month":4}]', 'a start day on some seasons only'),
  ('[{"name":"Été","month":1},{"name":"Automne","month":1,"day":15},{"name":"Hiver","month":1,"day":30}]', 'several seasons in a month, on different days'),
  ('[{"name":"Saison","month":0,"day":3.0}]', 'a whole day written with a decimal point'),
  ('[{"name":"Saison","month":0,"day":400}]', 'a day past the end of the month (the API checks it)')
) as cases(sql, label);

select throws_ok(format('select pg_temp.insert_seasons(%L)', sql), '23514', null, 'rejected: ' || label)
from (values
  ('{"name":"Hiver","month":0}', 'not an array'),
  ('[' || (select string_agg(format('{"name":"S%s","month":%s}', i, i), ',') from generate_series(0, 12) as i) || ']', '13 seasons'),
  ('["Hiver"]', 'a season that is not an object'),
  ('[{"name":"Hiver"}]', 'a missing month'),
  ('[{"month":0}]', 'a missing name'),
  ('[{"name":"Hiver","month":0,"colour":"sky"}]', 'an unknown key'),
  ('[{"name":"Hiver","month":0,"color":"azure"}]', 'a colour the app does not have'),
  ('[{"name":"Hiver","month":0,"color":"Sky"}]', 'a colour in the wrong case'),
  ('[{"name":"Hiver","month":0,"color":null}]', 'a null colour'),
  ('[{"name":"Hiver","month":0,"color":3}]', 'a colour that is not a string'),
  ('[{"name":"Hiver","month":"0"}]', 'a month that is not a number'),
  ('[{"name":"Hiver","month":0.5}]', 'a month that is not whole'),
  ('[{"name":"Hiver","month":-1}]', 'a negative month'),
  ('[{"name":3,"month":0}]', 'a name that is not a string'),
  ('[{"name":" ","month":0}]', 'a blank name'),
  ('[{"name":"' || repeat('x', 65) || '","month":0}]', 'a 65-character name'),
  ('[{"name":"Hiver","month":1},{"name":"Été","month":1.0}]', 'two seasons starting with the same month'),
  ('[{"name":"Hiver","month":1,"day":9},{"name":"Été","month":1,"day":9.0}]', 'two seasons starting on the same day'),
  ('[{"name":"Hiver","month":1},{"name":"Été","month":1,"day":1}]', 'two seasons on day 1, one without a day'),
  ('[{"name":"Hiver","month":0,"day":0}]', 'day 0'),
  ('[{"name":"Hiver","month":0,"day":-2}]', 'a negative day'),
  ('[{"name":"Hiver","month":0,"day":2.5}]', 'a day that is not whole'),
  ('[{"name":"Hiver","month":0,"day":"2"}]', 'a day that is not a number'),
  ('[{"name":"Hiver","month":0,"day":null}]', 'a null day')
) as cases(sql, label);

-- update_calendar_months ---------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000c001');

select lives_ok(
  $$ select public.update_calendar_months(
       9871,
       '[{"id":9881,"name":"Primo","days":30},{"id":9882,"name":"Secundo","days":30},{"id":9883,"name":"Tertio","days":30}]',
       '[]',
       new_seasons => '[{"name":"Été","month":0},{"name":"Hiver","month":2,"day":21}]'
     ) $$,
  'the GM can set the seasons with the months'
);
select results_eq(
  'select seasons from public.calendars where id = 9871',
  $$ values ('[{"name":"Été","month":0},{"name":"Hiver","month":2,"day":21}]'::jsonb) $$,
  'the seasons are replaced, start days included'
);

select lives_ok(
  $$ select public.update_calendar_months(
       9871,
       '[{"id":9881,"name":"Primo","days":30},{"id":9882,"name":"Secundo","days":31},{"id":9883,"name":"Tertio","days":30}]',
       '[]'
     ) $$,
  'the months can change without seasons'
);
select results_eq(
  'select seasons from public.calendars where id = 9871',
  $$ values ('[{"name":"Été","month":0},{"name":"Hiver","month":2,"day":21}]'::jsonb) $$,
  'without seasons, the seasons are left as they are'
);

select throws_ok(
  $$ select public.update_calendar_months(
       9871,
       '[{"id":9881,"name":"Primo","days":30},{"id":9882,"name":"Secundo","days":30},{"id":9883,"name":"Tertio","days":30}]',
       '[]',
       new_seasons => '[{"name":"Été","month":0,"day":5},{"name":"Hiver","month":0,"day":5}]'
     ) $$,
  '23514', null,
  'malformed seasons are refused'
);

select * from finish();
rollback;
