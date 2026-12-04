-- Eras: the `eras` column on calendars and the shape its check enforces, the `orphaned` flag on
-- events, and update_calendar_months replacing eras or moving them with their months.
begin;
select no_plan();

select has_column('public', 'calendars', 'eras', 'calendars have eras');
select col_type_is('public', 'calendars', 'eras', 'jsonb', 'eras are jsonb');
select col_not_null('public', 'calendars', 'eras', 'eras are never null');
select col_default_is('public', 'calendars', 'eras', '[]'::jsonb, 'no eras by default');

select has_column('public', 'calendar_events', 'orphaned', 'events can be orphaned');
select col_type_is('public', 'calendar_events', 'orphaned', 'boolean', 'orphaned is a boolean');
select col_not_null('public', 'calendar_events', 'orphaned', 'orphaned is never null');
select col_default_is('public', 'calendar_events', 'orphaned', 'false', 'events are not orphaned by default');

create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000e001', 'gm-eras@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9905, 'World', '00000000-0000-0000-0000-00000000e001', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9971, 'Calendar', 9905, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_months (id, name, days, position, calendar_id) values
  (9981, 'Primo', 30, 0, 9971),
  (9982, 'Secundo', 30, 1, 9971),
  (9983, 'Tertio', 30, 2, 9971);

select results_eq(
  $$ select eras from public.calendars where id = 9971 $$,
  $$ values ('[]'::jsonb) $$,
  'a calendar created without eras has none'
);

create function pg_temp.insert_eras(eras text) returns void language plpgsql as $$
begin
  insert into public.calendars (name, world_id, today, eras)
  values ('Calendar', 9905, '{"day":1,"month":0,"year":1}', eras::jsonb);
end $$;

-- An era from `start` to `end` (or none), as JSON
create function pg_temp.era(
  acronym text,
  start text,
  "end" text default null,
  reset_years boolean default false,
  ends_year boolean default false
) returns text language sql as $$
  select format(
    '{"name":"Ère %s","acronym":"%s","start":%s%s,"resetYears":%s,"endsYear":%s}',
    acronym, acronym, start, coalesce(',"end":' || "end", ''), to_jsonb(reset_years), to_jsonb(ends_year)
  )
$$;

-- Shape --------------------------------------------------------------------------------
select lives_ok(format('select pg_temp.insert_eras(%L)', sql), 'accepted: ' || label)
from (values
  ('[]', 'no eras'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}') || ']', 'an era still going on'),
  ('[' || pg_temp.era('AN', '{"day":13,"month":0,"year":10}') || ',' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}', '{"day":12,"month":0,"year":10}', true, false) || ']',
    'eras in any order, following each other'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}', '{"day":12,"month":0,"year":10}', false, true) || ',' || pg_temp.era('AN', '{"day":1,"month":0,"year":11}') || ']',
    'an era ending its year early, then one the next year'),
  ('[' || pg_temp.era('A', '{"day":1,"month":0,"year":0}', '{"day":5,"month":0,"year":0}') || ',' || pg_temp.era('B', '{"day":1,"month":0,"year":20}') || ']',
    'a gap between eras'),
  ('[' || pg_temp.era('A', '{"day":5,"month":1,"year":-300}', '{"day":5,"month":1,"year":-300}') || ']', 'a one-day era, before year 0'),
  ('[' || pg_temp.era('A', '{"day":1.0,"month":0.0,"year":2.0}') || ']', 'whole numbers written with a decimal point'),
  ('[' || pg_temp.era('A', '{"day":400,"month":7,"year":0}') || ']', 'a day or month the calendar may not have (the API checks it)'),
  ('[{"name":"' || repeat('x', 64) || '","acronym":"ABCDEFGH","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]',
    'a 64-character name and an 8-character acronym'),
  ('[' || (select string_agg(pg_temp.era('E' || i, format('{"day":1,"month":0,"year":%s}', i), format('{"day":1,"month":1,"year":%s}', i)), ',') from generate_series(1, 50) as i) || ']',
    '50 eras')
) as cases(sql, label);

select throws_ok(format('select pg_temp.insert_eras(%L)', sql), '23514', null, 'rejected: ' || label)
from (values
  (pg_temp.era('AL', '{"day":1,"month":0,"year":0}'), 'not an array'),
  ('[' || (select string_agg(pg_temp.era('E' || i, format('{"day":1,"month":0,"year":%s}', i), format('{"day":1,"month":1,"year":%s}', i)), ',') from generate_series(1, 51) as i) || ']',
    '51 eras'),
  ('["AL"]', 'an era that is not an object'),
  ('[{"name":"Lunes","acronym":"AL","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false,"color":"sky"}]', 'an unknown key'),
  ('[{"acronym":"AL","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]', 'a missing name'),
  ('[{"name":"Lunes","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]', 'a missing acronym'),
  ('[{"name":"Lunes","acronym":"AL","resetYears":false,"endsYear":false}]', 'a missing start'),
  ('[{"name":"Lunes","acronym":"AL","start":{"day":1,"month":0,"year":0},"endsYear":false}]', 'a missing resetYears'),
  ('[{"name":"Lunes","acronym":"AL","start":{"day":1,"month":0,"year":0},"resetYears":false}]', 'a missing endsYear'),
  ('[{"name":" ","acronym":"AL","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]', 'a blank name'),
  ('[{"name":"' || repeat('x', 65) || '","acronym":"AL","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]', 'a 65-character name'),
  ('[{"name":"Lunes","acronym":" ","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]', 'a blank acronym'),
  ('[{"name":"Lunes","acronym":"ABCDEFGHI","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]', 'a 9-character acronym'),
  ('[{"name":"Lunes","acronym":3,"start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]', 'an acronym that is not a string'),
  ('[{"name":"Lunes","acronym":"AL","start":{"day":1,"month":0,"year":0},"resetYears":"no","endsYear":false}]', 'resetYears not a boolean'),
  ('[{"name":"Lunes","acronym":"AL","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":null}]', 'endsYear not a boolean'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}', '{"day":1,"month":0,"year":0}') || ',' || pg_temp.era('al ', '{"day":1,"month":0,"year":5}') || ']',
    'two acronyms the same, ignoring case and spaces'),
  ('[' || pg_temp.era('AL', '{"day":0,"month":0,"year":0}') || ']', 'day 0'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":-1,"year":0}') || ']', 'a negative month'),
  ('[' || pg_temp.era('AL', '{"day":1.5,"month":0,"year":0}') || ']', 'a day that is not whole'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0.5}') || ']', 'a year that is not whole'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":"0","year":0}') || ']', 'a month that is not a number'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":0}') || ']', 'a date without a year'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0,"era":1}') || ']', 'a date with an unknown key'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}', 'null') || ']', 'a null end'),
  ('[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}', null, false, true) || ']', 'ending its year without an end'),
  ('[' || pg_temp.era('AL', '{"day":2,"month":1,"year":5}', '{"day":1,"month":1,"year":5}') || ']', 'an end before the start'),
  ('[' || pg_temp.era('A', '{"day":1,"month":0,"year":0}', '{"day":1,"month":0,"year":10}') || ',' || pg_temp.era('B', '{"day":1,"month":0,"year":10}') || ']',
    'an era starting on the last day of another'),
  ('[' || pg_temp.era('A', '{"day":1,"month":0,"year":0}', '{"day":1,"month":0,"year":100}') || ',' || pg_temp.era('B', '{"day":1,"month":0,"year":10}', '{"day":1,"month":0,"year":20}') || ']',
    'an era inside another'),
  ('[' || pg_temp.era('A', '{"day":1,"month":0,"year":0}') || ',' || pg_temp.era('B', '{"day":1,"month":0,"year":10}', '{"day":1,"month":0,"year":20}') || ']',
    'an era without an end before another'),
  ('[' || pg_temp.era('A', '{"day":1,"month":0,"year":5}') || ',' || pg_temp.era('B', '{"day":1,"month":0,"year":5}') || ']',
    'two eras starting on the same day'),
  ('[' || pg_temp.era('A', '{"day":1,"month":0,"year":0}', '{"day":12,"month":0,"year":10}', false, true) || ',' || pg_temp.era('B', '{"day":13,"month":0,"year":10}') || ']',
    'an era starting on a day an earlier era removes')
) as cases(sql, label);

-- update_calendar_months ---------------------------------------------------------------
insert into public.calendar_events (id, title, start_date, calendar_id) values
  (9991, 'Event', '{"day":3,"month":0,"year":4}', 9971);

select pg_temp.as_user('00000000-0000-0000-0000-00000000e001');

select lives_ok(
  format(
    $$ select public.update_calendar_months(
         9971,
         '[{"id":9981,"name":"Primo","days":30},{"id":9982,"name":"Secundo","days":30},{"id":9983,"name":"Tertio","days":30}]',
         '[]',
         new_eras => %L
       ) $$,
    '[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}', '{"day":10,"month":1,"year":4}', true, true) || ',' || pg_temp.era('AN', '{"day":5,"month":2,"year":5}') || ']'
  ),
  'the GM can set the eras with the months'
);
select results_eq(
  $$ select jsonb_path_query_array(eras, '$[*].acronym') from public.calendars where id = 9971 $$,
  $$ values ('["AL", "AN"]'::jsonb) $$,
  'the eras are replaced'
);

select lives_ok(
  $$ select public.update_calendar_months(
       9971,
       '[{"id":9983,"name":"Tertio","days":30},{"id":9981,"name":"Primo","days":30},{"id":9982,"name":"Secundo","days":31}]',
       '[]'
     ) $$,
  'the months can move without eras'
);
select results_eq(
  $$ select eras -> 0 -> 'start', eras -> 0 -> 'end', eras -> 1 -> 'start', eras -> 1 ? 'end'
     from public.calendars where id = 9971 $$,
  $$ values (
       '{"day":1,"month":1,"year":0}'::jsonb,
       '{"day":10,"month":2,"year":4}'::jsonb,
       '{"day":5,"month":0,"year":5}'::jsonb,
       false
     ) $$,
  'without eras, the stored eras follow their months'
);
select results_eq(
  $$ select eras -> 0 ->> 'name', (eras -> 0 ->> 'resetYears')::boolean, (eras -> 0 ->> 'endsYear')::boolean
     from public.calendars where id = 9971 $$,
  $$ values ('Ère AL', true, true) $$,
  'moving an era keeps the rest of it'
);

select throws_ok(
  $$ select public.update_calendar_months(
       9971,
       '[{"id":9981,"name":"Primo","days":30},{"id":9982,"name":"Secundo","days":31}]',
       '[]'
     ) $$,
  '23503', 'month_has_era',
  'without eras, a month an era starts in cannot be deleted'
);

select lives_ok(
  format(
    $$ select public.update_calendar_months(
         9971,
         '[{"id":9981,"name":"Primo","days":30},{"id":9982,"name":"Secundo","days":31}]',
         '[]',
         new_eras => %L
       ) $$,
    '[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}') || ']'
  ),
  'with eras no longer in it, the month can go'
);
select results_eq(
  $$ select eras from public.calendars where id = 9971 $$,
  format($$ values (%L::jsonb) $$, '[' || pg_temp.era('AL', '{"day":1,"month":0,"year":0}') || ']'),
  'the new eras are kept as sent'
);

select throws_ok(
  format(
    $$ select public.update_calendar_months(
         9971,
         '[{"id":9981,"name":"Primo","days":30},{"id":9982,"name":"Secundo","days":31}]',
         '[]',
         new_eras => %L
       ) $$,
    '[' || pg_temp.era('A', '{"day":1,"month":0,"year":0}') || ',' || pg_temp.era('B', '{"day":1,"month":0,"year":3}') || ']'
  ),
  '23514', null,
  'malformed eras are refused'
);

select lives_ok(
  $$ update public.calendar_events set orphaned = true where id = 9991 $$,
  'the GM can mark an event orphaned'
);
select results_eq(
  $$ select orphaned from public.calendar_events where id = 9991 $$,
  $$ values (true) $$,
  'the event is orphaned'
);

select * from finish();
rollback;
