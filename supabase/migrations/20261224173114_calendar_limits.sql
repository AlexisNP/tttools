create function public.is_valid_rpg_date(d jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(d) is distinct from 'object' then false
    when jsonb_typeof(d -> 'day') is distinct from 'number'
      or jsonb_typeof(d -> 'month') is distinct from 'number'
      or jsonb_typeof(d -> 'year') is distinct from 'number' then false
    when (d ->> 'day')::numeric % 1 <> 0
      or (d ->> 'month')::numeric % 1 <> 0
      or (d ->> 'year')::numeric % 1 <> 0 then false
    else (d ->> 'day')::numeric between 1 and 2000
      and (d ->> 'month')::numeric between -1 and 49
      and (d ->> 'year')::numeric between -1000000 and 1000000
  end
$$;

alter table public.calendars
  add constraint calendars_name_check check (char_length(name) <= 120),
  add constraint calendars_today_check check (public.is_valid_rpg_date(today::jsonb)),
  add constraint calendars_era_dates_check check (
    not jsonb_path_exists(eras, '$[*].*.year ? (@ < -1000000 || @ > 1000000)')
  );
alter table public.calendar_months
  add constraint calendar_months_name_check check (char_length(name) <= 64),
  add constraint calendar_months_days_check check (days <= 1000);
alter table public.calendar_events
  add constraint calendar_events_dates_check check (
    public.is_valid_rpg_date(start_date::jsonb)
    and (end_date is null or json_typeof(end_date) = 'null' or public.is_valid_rpg_date(end_date::jsonb))
    and (
      coalesce(jsonb_typeof(repeat -> 'until'), 'null') = 'null'
      or public.is_valid_rpg_date(repeat -> 'until')
    )
  );
alter table public.worlds
  add constraint worlds_text_check check (
    char_length(name) <= 120 and (description is null or char_length(description) <= 5000)
  );
alter table public.characters
  add constraint characters_text_check check (
    char_length(name) <= 120 and (description is null or char_length(description) <= 5000)
  ),
  add constraint characters_dates_check check (
    public.is_valid_rpg_date(birth::jsonb)
    and (death is null or json_typeof(death) = 'null' or public.is_valid_rpg_date(death::jsonb))
  );

create index calendars_world_id_idx on public.calendars (world_id);
create index worlds_gm_id_idx on public.worlds (gm_id);
create index calendar_months_calendar_id_idx on public.calendar_months (calendar_id);
create index calendar_moons_calendar_id_idx on public.calendar_moons (calendar_id);
create index calendar_event_categories_calendar_id_idx on public.calendar_event_categories (calendar_id);
create index calendar_events_calendar_id_idx on public.calendar_events (calendar_id);
create index characters_world_id_idx on public.characters (world_id);

create function private.limit_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  over_limit boolean;
begin
  execute format(
    'select exists (
       select 1 from public.%1$I t
       where t.%2$I in (select a.%2$I from added a)
       group by t.%2$I
       having count(*) > $1
     )',
    tg_table_name, tg_argv[0]
  ) into over_limit using tg_argv[1]::int;
  if over_limit then
    raise exception 'too_many_rows' using errcode = '54000', detail = tg_table_name;
  end if;
  return null;
end;
$$;

do $$
declare
  rule record;
begin
  for rule in select * from (values
    ('worlds', 'gm_id', 50),
    ('calendars', 'world_id', 50),
    ('calendar_months', 'calendar_id', 50),
    ('calendar_moons', 'calendar_id', 12),
    ('calendar_event_categories', 'calendar_id', 50),
    ('calendar_events', 'calendar_id', 5000),
    ('characters', 'world_id', 2000)
  ) as r(tab, parent, most)
  loop
    execute format(
      'create trigger limit_rows_insert after insert on public.%I referencing new table as added
       for each statement execute function private.limit_rows(%L, %L)', rule.tab, rule.parent, rule.most);
    execute format(
      'create trigger limit_rows_update after update on public.%I referencing new table as added
       for each statement execute function private.limit_rows(%L, %L)', rule.tab, rule.parent, rule.most);
  end loop;
end $$;
