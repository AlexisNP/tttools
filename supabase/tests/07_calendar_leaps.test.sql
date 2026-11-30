-- Leap days and extra days: the `leap_rules` column on calendars, the `kind` and `in_week`
-- columns on months, and the shapes their checks enforce.
begin;
select no_plan();

select has_column('public', 'calendars', 'leap_rules', 'calendars have leap rules');
select col_type_is('public', 'calendars', 'leap_rules', 'jsonb', 'leap rules are jsonb');
select col_not_null('public', 'calendars', 'leap_rules', 'leap rules are never null');
select col_default_is('public', 'calendars', 'leap_rules', '[]'::jsonb, 'no leap rules by default');
select has_column('public', 'calendar_months', 'kind', 'months have a kind');
select col_type_is('public', 'calendar_months', 'kind', 'text', 'the kind is text');
select col_not_null('public', 'calendar_months', 'kind', 'the kind is never null');
select col_default_is('public', 'calendar_months', 'kind', 'month', 'months are regular months by default');
select has_column('public', 'calendar_months', 'in_week', 'months say whether they are in the week');
select col_type_is('public', 'calendar_months', 'in_week', 'boolean', 'in_week is a boolean');
select col_not_null('public', 'calendar_months', 'in_week', 'in_week is never null');
select col_default_is('public', 'calendar_months', 'in_week', true, 'months are in the week by default');

insert into public.worlds (id, name, state) values (9803, 'World', 'published');

-- A calendar and a month without leap rules, kind or in_week given
insert into public.calendars (id, name, world_id, today, state) values
  (9831, 'Calendar', 9803, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_months (id, name, days, position, calendar_id) values
  (9832, 'Month', 30, 0, 9831);
select results_eq(
  $$ select leap_rules from public.calendars where id = 9831 $$,
  $$ values ('[]'::jsonb) $$,
  'a calendar created without leap rules has none'
);
select results_eq(
  $$ select kind, in_week from public.calendar_months where id = 9832 $$,
  $$ values ('month', true) $$,
  'a month created without kind is a regular month in the week'
);

create function pg_temp.insert_rules(leap_rules text) returns void language plpgsql as $$
begin
  insert into public.calendars (name, world_id, today, leap_rules)
  values ('Calendar', 9803, '{"day":1,"month":0,"year":1}', leap_rules::jsonb);
end $$;

create function pg_temp.insert_month(kind text, days int, in_week boolean) returns void language plpgsql as $$
begin
  insert into public.calendar_months (name, days, position, kind, in_week, calendar_id)
  values ('Month', days, 1, kind, in_week, 9831);
end $$;

-- Leap rules -------------------------------------------------------------------------
select lives_ok(format('select pg_temp.insert_rules(%L)', sql), 'accepted: ' || label)
from (values
  ('[]', 'no rules'),
  ('[{"month":1,"days":1,"every":4,"offset":0},{"month":1,"days":-1,"every":100,"offset":0},{"month":1,"days":1,"every":400,"offset":0}]', 'Gregorian rules'),
  ('[{"month":0,"days":-31,"every":10000,"offset":9999}]', 'the largest values'),
  ('[{"month":0,"days":31,"every":1,"offset":0}]', 'every year'),
  ('[{"month":0,"days":1.0,"every":4,"offset":0}]', 'a whole number written with a decimal point'),
  ('[' || repeat('{"month":0,"days":1,"every":4,"offset":0},', 11) || '{"month":0,"days":1,"every":4,"offset":0}]', '12 rules')
) as cases(sql, label);

select throws_ok(format('select pg_temp.insert_rules(%L)', sql), '23514', null, 'rejected: ' || label)
from (values
  ('{"month":0,"days":1,"every":4,"offset":0}', 'not an array'),
  ('[' || repeat('{"month":0,"days":1,"every":4,"offset":0},', 12) || '{"month":0,"days":1,"every":4,"offset":0}]', '13 rules'),
  ('[1]', 'a rule that is not an object'),
  ('[{"month":0,"days":1,"every":4}]', 'a missing offset'),
  ('[{"month":0,"days":1,"every":4,"offset":null}]', 'a null offset'),
  ('[{"month":0,"days":1,"every":4,"offset":0,"name":"x"}]', 'an unknown key'),
  ('[{"month":"0","days":1,"every":4,"offset":0}]', 'a month that is not a number'),
  ('[{"month":0.5,"days":1,"every":4,"offset":0}]', 'a month that is not whole'),
  ('[{"month":-1,"days":1,"every":4,"offset":0}]', 'a negative month'),
  ('[{"month":0,"days":0,"every":4,"offset":0}]', 'no days'),
  ('[{"month":0,"days":32,"every":4,"offset":0}]', 'more than 31 days'),
  ('[{"month":0,"days":-32,"every":4,"offset":0}]', 'removing more than 31 days'),
  ('[{"month":0,"days":1,"every":0,"offset":0}]', 'every 0 years'),
  ('[{"month":0,"days":1,"every":10001,"offset":0}]', 'every 10001 years'),
  ('[{"month":0,"days":1,"every":4,"offset":4}]', 'an offset past the cycle'),
  ('[{"month":0,"days":1,"every":4,"offset":-1}]', 'a negative offset')
) as cases(sql, label);

select lives_ok(
  $$ update public.calendars set leap_rules = '[{"month":0,"days":1,"every":4,"offset":0}]' where id = 9831 $$,
  'leap rules can be set on an existing calendar'
);

-- Months and extra days --------------------------------------------------------------
select lives_ok(format('select pg_temp.insert_month(%L, %s, %L)', kind, days, in_week), 'accepted: ' || label)
from (values
  ('month', 12, true, 'a 12-day month'),
  ('extra', 0, true, 'an empty block of extra days'),
  ('extra', 11, false, '11 extra days outside the week')
) as cases(kind, days, in_week, label);

select throws_ok(format('select pg_temp.insert_month(%L, %s, %L)', kind, days, in_week), '23514', null, 'rejected: ' || label)
from (values
  ('month', 11, true, 'an 11-day month'),
  ('month', 30, false, 'a regular month outside the week'),
  ('extra', 12, true, '12 extra days'),
  ('extra', -1, true, 'fewer than 0 extra days'),
  ('festival', 1, true, 'an unknown kind')
) as cases(kind, days, in_week, label);

select throws_ok(
  $$ update public.calendar_months set kind = 'extra' where id = 9832 $$,
  '23514', null,
  'a 30-day month cannot become extra days'
);

select * from finish();
rollback;
