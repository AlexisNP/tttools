-- update_calendar_months: replaces a calendar's months and leap rules, moving event dates along
-- with their month and keeping the events of a deleted month as orphans, as the calendar's GM
-- only.
begin;
select no_plan();

create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000b001', 'gm-months@test.local'),
  ('00000000-0000-0000-0000-00000000b002', 'other-months@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9804, 'World', '00000000-0000-0000-0000-00000000b001', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9841, 'Calendar', 9804, '{"day":1,"month":0,"year":1}', 'published');
-- Positions numbered from 1, like older data: months are ordered by position, never read by it
insert into public.calendar_months (id, name, days, position, calendar_id) values
  (9851, 'Primo', 30, 1, 9841),
  (9852, 'Secundo', 28, 2, 9841),
  (9853, 'Tertio', 31, 3, 9841);
-- In Secundo, from Primo to Tertio (repeating until Tertio), and in Tertio
insert into public.calendar_events (id, title, start_date, end_date, repeat, calendar_id) values
  (9861, 'In Secundo', '{"day":3,"month":1,"year":5}', null, null, 9841),
  (9862, 'Spanning', '{"day":3,"month":0,"year":5}', '{"day":2,"month":2,"year":5}',
    '{"unit":"year","every":1,"until":{"day":1,"month":2,"year":9}}', 9841),
  (9863, 'In Tertio', '{"day":3,"month":2,"year":5}', null, null, 9841);

create function pg_temp.months() returns table (id bigint, name text, days int, kind text, in_week boolean, "position" int)
language sql as $$
  select id, name, days, kind, in_week, position from public.calendar_months
  where calendar_id = 9841 order by position
$$;
create function pg_temp.event_months(event bigint) returns text language sql as $$
  select concat_ws(' ', start_date ->> 'month', end_date ->> 'month', repeat -> 'until' ->> 'month')
  from public.calendar_events where id = event
$$;

-- Another user ------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000b002');
select throws_ok(
  $$ select public.update_calendar_months(9841, '[{"id":9851,"name":"Hacked","days":30}]', '[]') $$,
  'P0002', null,
  'another user cannot change the months'
);

-- The GM ------------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000b001');

select lives_ok(
  $$ select public.update_calendar_months(9841, '[
       {"id":9851,"name":"Primo","days":30},
       {"name":"Feast","days":2,"kind":"extra","in_week":false},
       {"id":9852,"name":"Secundo","days":29},
       {"id":9853,"name":"Tertio","days":31}
     ]', '[{"month":1,"days":1,"every":4,"offset":0}]') $$,
  'the GM can add extra days between months'
);
select results_eq(
  'select id, name, days, kind, in_week, "position" from pg_temp.months() where name <> ''Feast''',
  $$ values (9851::bigint, 'Primo', 30, 'month', true, 0), (9852::bigint, 'Secundo', 29, 'month', true, 2),
            (9853::bigint, 'Tertio', 31, 'month', true, 3) $$,
  'kept months are updated and renumbered from 0'
);
select results_eq(
  $$ select name, days, kind, in_week, "position" from pg_temp.months() where name = 'Feast' $$,
  $$ values ('Feast', 2, 'extra', false, 1) $$,
  'new months are added where they are listed'
);
select results_eq(
  $$ select pg_temp.event_months(9861) union all select pg_temp.event_months(9862) union all select pg_temp.event_months(9863) $$,
  $$ values ('2'), ('0 3 3'), ('3') $$,
  'event dates follow their month, end and repeat end included'
);
select results_eq(
  'select leap_rules from public.calendars where id = 9841',
  $$ values ('[{"month":1,"days":1,"every":4,"offset":0}]'::jsonb) $$,
  'the leap rules are replaced'
);

select lives_ok(
  $$ select public.update_calendar_months(9841, '[
       {"id":9853,"name":"Tertio","days":31},
       {"id":9851,"name":"Primo","days":30},
       {"id":9852,"name":"Secundo","days":29}
     ]', '[]') $$,
  'the GM can reorder months, and delete one no event is in'
);
select results_eq(
  'select name from pg_temp.months()',
  $$ values ('Tertio'), ('Primo'), ('Secundo') $$,
  'months are in their new order, the deleted one gone'
);
select results_eq(
  $$ select pg_temp.event_months(9861) union all select pg_temp.event_months(9862) union all select pg_temp.event_months(9863) $$,
  $$ values ('2'), ('1 0 0'), ('0') $$,
  'event dates follow reordered months'
);
select results_eq(
  $$ select today ->> 'month' from public.calendars where id = 9841 $$,
  $$ values ('1') $$,
  'today follows its month'
);

select throws_ok(
  $$ select public.update_calendar_months(9841, '[{"id":9853,"name":"Tertio","days":31},{"id":9851,"name":"Primo","days":30},{"id":9852,"name":"Secundo","days":29},{"id":9853,"name":"Again","days":31}]', '[]') $$,
  '22023', 'unknown_month',
  'a month cannot be listed twice'
);
select throws_ok(
  $$ select public.update_calendar_months(9841, '[{"id":9101,"name":"Elsewhere","days":31}]', '[]') $$,
  '22023', 'unknown_month',
  'another calendar''s month cannot be taken'
);
select throws_ok(
  $$ select public.update_calendar_months(9841, '[{"id":9853,"name":"Tertio","days":31},{"id":9851,"name":"Primo","days":30},{"id":9852,"name":"Secundo","days":5}]', '[]') $$,
  '23514', null,
  'month checks still apply'
);
select results_eq(
  'select name, days from pg_temp.months()',
  $$ values ('Tertio', 31), ('Primo', 30), ('Secundo', 29) $$,
  'a refused change leaves the months as they were'
);

-- Today is in Primo; no event is
update public.calendar_events set start_date = '{"day":3,"month":0,"year":5}', end_date = null, repeat = null
  where calendar_id = 9841;
select throws_ok(
  $$ select public.update_calendar_months(9841, '[{"id":9853,"name":"Tertio","days":31},{"id":9852,"name":"Secundo","days":29}]', '[]') $$,
  '23503', 'month_has_today',
  'the month today is in cannot be deleted'
);
select lives_ok(
  $$ select public.update_calendar_months(9841, '[{"id":9853,"name":"Tertio","days":31},{"id":9852,"name":"Secundo","days":29}]', '[]', '{"day":2,"month":1,"year":1}') $$,
  'it can, with a new today'
);
select results_eq(
  $$ select today::jsonb from public.calendars where id = 9841 $$,
  $$ values ('{"day":2,"month":1,"year":1}'::jsonb) $$,
  'the new today is saved'
);

-- Deleted months: their events are kept, orphaned ---------------------------------------
-- Months: Tertio (0), Secundo (1), and Quarto (2) added. 9861 is in Secundo; 9862 starts in
-- Tertio and ends and repeats until Secundo; 9863 starts in Tertio and repeats until Secundo;
-- 9864 is in Quarto.
select lives_ok(
  $$ select public.update_calendar_months(9841, '[{"id":9853,"name":"Tertio","days":31},{"id":9852,"name":"Secundo","days":29},{"name":"Quarto","days":30}]', '[]') $$,
  'a month can be added after the others'
);
update public.calendar_events set start_date = '{"day":3,"month":1,"year":5}' where id = 9861;
update public.calendar_events set
  end_date = '{"day":2,"month":1,"year":5}',
  repeat = '{"unit":"year","every":1,"until":{"day":1,"month":1,"year":9}}'
  where id = 9862;
update public.calendar_events set repeat = '{"unit":"day","every":7,"until":{"day":1,"month":1,"year":6}}'
  where id = 9863;
reset role;
insert into public.calendar_events (id, title, start_date, calendar_id) values
  (9864, 'In Quarto', '{"day":4,"month":2,"year":5}', 9841);
set local role authenticated;

create function pg_temp.removed(event bigint) returns text language sql as $$
  select concat_ws(' ', orphaned::text, removed_months::text) from public.calendar_events where id = event
$$;
create function pg_temp.quarto() returns jsonb language sql as $$
  select jsonb_build_object('id', id, 'name', 'Quarto', 'days', 30)
  from public.calendar_months where calendar_id = 9841 and name = 'Quarto'
$$;

select lives_ok(
  $$ select public.update_calendar_months(9841, jsonb_build_array('{"id":9853,"name":"Tertio","days":31}'::jsonb, pg_temp.quarto()), '[]', '{"day":2,"month":0,"year":1}') $$,
  'a month events are in can be deleted'
);
select results_eq(
  $$ select pg_temp.event_months(9861) union all select pg_temp.event_months(9862)
     union all select pg_temp.event_months(9863) union all select pg_temp.event_months(9864) $$,
  $$ values ('-1'), ('0 -1 -1'), ('0 -1'), ('1') $$,
  'dates in the deleted month get month -1, the others follow their month'
);
select results_eq(
  $$ select pg_temp.removed(9861) union all select pg_temp.removed(9862)
     union all select pg_temp.removed(9863) union all select pg_temp.removed(9864) $$,
  $$ values ('true {"startDate": "Secundo"}'), ('true {"endDate": "Secundo", "repeatUntil": "Secundo"}'),
            ('true {"repeatUntil": "Secundo"}'), ('false') $$,
  'their events are orphaned, with the name of the month each date was in'
);
select results_eq(
  $$ select start_date::jsonb from public.calendar_events where id = 9861 $$,
  $$ values ('{"day":3,"month":-1,"year":5}'::jsonb) $$,
  'a date in the deleted month keeps its day and year'
);

select lives_ok(
  $$ select public.update_calendar_months(9841, jsonb_build_array(pg_temp.quarto(), '{"id":9853,"name":"Tertio","days":31}'::jsonb), '[]') $$,
  'the months left can be reordered'
);
select results_eq(
  $$ select pg_temp.event_months(9861) union all select pg_temp.event_months(9862)
     union all select pg_temp.event_months(9864) $$,
  $$ values ('-1'), ('1 -1 -1'), ('0') $$,
  'month -1 stays as it is when months move'
);

select lives_ok(
  $$ select public.update_calendar_months(9841, jsonb_build_array(pg_temp.quarto()), '[]', '{"day":1,"month":0,"year":1}') $$,
  'another month events are in can be deleted'
);
select results_eq(
  $$ select pg_temp.event_months(9862) union all select pg_temp.removed(9862)
     union all select pg_temp.removed(9861) $$,
  $$ values ('-1 -1 -1'), ('true {"endDate": "Secundo", "startDate": "Tertio", "repeatUntil": "Secundo"}'),
            ('true {"startDate": "Secundo"}') $$,
  'the names of months deleted earlier are kept'
);

select throws_ok(
  $$ update public.calendar_events set removed_months = '{"other":"Secundo"}' where id = 9864 $$,
  '23514', null,
  'deleted months are named for the event''s dates only'
);
select throws_ok(
  $$ update public.calendar_events set removed_months = jsonb_build_object('startDate', repeat('x', 65)) where id = 9864 $$,
  '23514', null,
  'a deleted month''s name has at most 64 characters'
);
select throws_ok(
  $$ update public.calendar_events set removed_months = '{"endDate":""}' where id = 9864 $$,
  '23514', null,
  'a deleted month''s name is not empty'
);
select throws_ok(
  $$ update public.calendar_events set removed_months = '{"endDate":3}' where id = 9864 $$,
  '23514', null,
  'a deleted month''s name is text'
);
select lives_ok(
  $$ update public.calendar_events set removed_months = null where id = 9861 $$,
  'the names can be cleared'
);

select * from finish();
rollback;
