-- update_calendar_months: replaces a calendar's months and leap rules, moving event dates along
-- with their month, as the calendar's GM only.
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
  $$ select public.update_calendar_months(9841, '[{"id":9853,"name":"Tertio","days":31},{"id":9851,"name":"Primo","days":30}]', '[]') $$,
  '23503', 'month_has_events',
  'a month an event is in cannot be deleted'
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

select * from finish();
rollback;
