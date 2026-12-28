alter table public.characters
  drop constraint characters_dates_check,
  alter column birth drop not null,
  add column hidden boolean not null default true,
  add column short_id text not null unique default public.generate_short_id(),
  add column calendar_id bigint references public.calendars on delete set null,
  add constraint characters_dates_check check (
    (birth is null or json_typeof(birth) = 'null' or public.is_valid_rpg_date(birth::jsonb))
    and (death is null or json_typeof(death) = 'null' or public.is_valid_rpg_date(death::jsonb))
  ),
  add constraint characters_name_check check (btrim(name) <> '');
create index characters_calendar_id_idx on public.characters (calendar_id);

create trigger handle_updated_at before update on public.characters
  for each row execute procedure extensions.moddatetime (updated_at);

create table public.character_hidden_dates (
  character_id    bigint primary key references public.characters on delete cascade,
  birth           json,
  death           json,
  constraint character_hidden_dates_check check (
    num_nonnulls(birth, death) > 0
    and (birth is null or public.is_valid_rpg_date(birth::jsonb))
    and (death is null or public.is_valid_rpg_date(death::jsonb))
  )
);

insert into public.character_hidden_dates (character_id, birth, death)
select c.id,
  case when c.hidden_birth then nullif(c.birth::jsonb, 'null')::json end,
  case when c.hidden_death then nullif(c.death::jsonb, 'null')::json end
from public.characters c
where (c.hidden_birth and nullif(c.birth::jsonb, 'null') is not null)
  or (c.hidden_death and nullif(c.death::jsonb, 'null') is not null);
update public.characters set
  birth = case when hidden_birth then null else birth end,
  death = case when hidden_death then null else death end
where hidden_birth or hidden_death;

create table public.character_sections (
  id              bigint generated always as identity primary key,
  character_id    bigint not null references public.characters on delete cascade,
  title           text not null,
  content         text not null default '',
  position        int not null default 0,
  hidden          boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint character_sections_text_check check (
    btrim(title) <> '' and char_length(title) <= 120 and char_length(content) <= 20000
  )
);
create index character_sections_character_id_idx on public.character_sections (character_id);
create trigger handle_updated_at before update on public.character_sections
  for each row execute procedure extensions.moddatetime (updated_at);
create trigger limit_rows_insert after insert on public.character_sections referencing new table as added
  for each statement execute function private.limit_rows('character_id', '20');
create trigger limit_rows_update after update on public.character_sections referencing new table as added
  for each statement execute function private.limit_rows('character_id', '20');

alter table public.character_hidden_dates enable row level security;
alter table public.character_sections enable row level security;
revoke all on public.character_hidden_dates, public.character_sections from anon, authenticated;
grant select, delete on public.character_hidden_dates to authenticated;
grant insert (character_id, birth, death) on public.character_hidden_dates to authenticated;
grant update (birth, death) on public.character_hidden_dates to authenticated;
grant select on public.character_sections to anon, authenticated;
grant delete on public.character_sections to authenticated;
grant insert (character_id, title, content, position, hidden) on public.character_sections to authenticated;
grant update (title, content, position, hidden) on public.character_sections to authenticated;
grant insert (hidden, calendar_id), update (hidden, calendar_id) on public.characters to authenticated;

alter policy "Allow public access to characters of published worlds" on public.characters
  using (
    not hidden and exists (
      select 1 from public.worlds w where w.id = characters.world_id and w.state = 'published'
    )
  );
alter policy "Allow GMs to add characters to their worlds" on public.characters
  with check (
    exists (
      select 1 from public.worlds w
      where w.id = characters.world_id and w.gm_id = (select auth.uid())
    )
    and (calendar_id is null or exists (
      select 1 from public.calendars c
      where c.id = characters.calendar_id and c.world_id = characters.world_id
    ))
  );
alter policy "Allow GMs to update their characters" on public.characters
  with check (
    exists (
      select 1 from public.worlds w
      where w.id = characters.world_id and w.gm_id = (select auth.uid())
    )
    and (calendar_id is null or exists (
      select 1 from public.calendars c
      where c.id = characters.calendar_id and c.world_id = characters.world_id
    ))
  );

create policy "Allow GMs to manage their characters' hidden dates" on public.character_hidden_dates
  for all to authenticated
  using (
    exists (
      select 1 from public.characters c join public.worlds w on w.id = c.world_id
      where c.id = character_hidden_dates.character_id and w.gm_id = (select auth.uid())
    )
  );
create policy "Allow GMs to manage their characters' sections" on public.character_sections
  for all to authenticated
  using (
    exists (
      select 1 from public.characters c join public.worlds w on w.id = c.world_id
      where c.id = character_sections.character_id and w.gm_id = (select auth.uid())
    )
  );
create policy "Allow public access to the sections of public characters" on public.character_sections
  for select to anon, authenticated
  using (
    not hidden and exists (
      select 1 from public.characters c
      join public.worlds w on w.id = c.world_id
      where c.id = character_sections.character_id and not c.hidden and w.state = 'published'
    )
  );
create policy "Banned accounts cannot post" on public.character_hidden_dates
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );
create policy "Banned accounts cannot post" on public.character_sections
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

create function public.save_character(
  details jsonb,
  target_character bigint default null,
  target_world bigint default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved bigint;
  birth_value json := nullif(details -> 'birth', 'null')::json;
  death_value json := nullif(details -> 'death', 'null')::json;
  birth_hidden boolean := coalesce((details ->> 'hiddenBirth')::boolean, false);
  death_hidden boolean := coalesce((details ->> 'hiddenDeath')::boolean, false);
begin
  if target_character is null then
    insert into public.characters (name, description, hidden, calendar_id, birth, death, wiki, world_id)
    values (
      details ->> 'name', details ->> 'description', (details ->> 'hidden')::boolean,
      (details ->> 'calendarId')::bigint,
      case when not birth_hidden then birth_value end, case when not death_hidden then death_value end,
      details ->> 'wiki', target_world
    )
    returning id into saved;
  else
    update public.characters c set
      name = details ->> 'name',
      description = details ->> 'description',
      hidden = (details ->> 'hidden')::boolean,
      calendar_id = (details ->> 'calendarId')::bigint,
      birth = case when not birth_hidden then birth_value end,
      death = case when not death_hidden then death_value end,
      wiki = details ->> 'wiki'
    where c.id = target_character
    returning c.id into saved;
    if saved is null then
      raise exception 'character_not_found' using errcode = 'P0002';
    end if;
    delete from public.character_hidden_dates h where h.character_id = saved;
  end if;

  if (birth_hidden and birth_value is not null) or (death_hidden and death_value is not null) then
    insert into public.character_hidden_dates (character_id, birth, death)
    values (saved, case when birth_hidden then birth_value end, case when death_hidden then death_value end);
  end if;
  return saved;
end;
$$;

create function public.order_character_sections(target_character bigint, section_ids bigint[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  updated bigint;
begin
  update public.character_sections s set position = o.ordinality - 1
  from unnest(section_ids) with ordinality as o(id, ordinality)
  where s.id = o.id and s.character_id = target_character;
  get diagnostics updated = row_count;
  if updated <> cardinality(section_ids)
    or updated <> (select count(*) from public.character_sections s where s.character_id = target_character) then
    raise exception 'unknown_section' using errcode = '22023';
  end if;
end;
$$;

create function private.moved_date(d json, moved jsonb, removed text[])
returns json
language sql
immutable
set search_path = ''
as $$
  select case
    when d ->> 'month' = any(removed)
      then jsonb_set(jsonb_set(d::jsonb, '{month}', '-1'), '{day}', '1')::json
    when moved ? (d ->> 'month') then jsonb_set(d::jsonb, '{month}', moved -> (d ->> 'month'))::json
    else d
  end
$$;
create function private.move_character_dates(target_calendar bigint, moved jsonb, removed text[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.characters c set
    birth = private.moved_date(c.birth, moved, removed),
    death = private.moved_date(c.death, moved, removed)
  where c.calendar_id = target_calendar and num_nonnulls(c.birth, c.death) > 0;
  update public.character_hidden_dates h set
    birth = private.moved_date(h.birth, moved, removed),
    death = private.moved_date(h.death, moved, removed)
  from public.characters c
  where c.id = h.character_id and c.calendar_id = target_calendar;
$$;

create function private.detach_characters()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.characters c set calendar_id = null
  where c.calendar_id = new.id and c.world_id <> new.world_id;
  return null;
end;
$$;
create trigger detach_characters after update of world_id on public.calendars
  for each row when (old.world_id is distinct from new.world_id)
  execute function private.detach_characters();

revoke execute on function public.save_character, public.order_character_sections from public, anon;

create or replace function public.update_calendar_months(
  target_calendar bigint,
  new_months jsonb,
  new_leap_rules jsonb,
  new_today json default null,
  new_seasons jsonb default null,
  new_eras jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  old_ids bigint[];
  kept_ids bigint[];
  -- Old index of each kept month (as text, like a date's month read with ->>) to its new index
  moved jsonb;
  removed text[];
  -- Old index of each deleted month (as text) to its name
  removed_names jsonb;
begin
  perform 1 from public.calendars c where c.id = target_calendar for update;
  if not found then
    raise exception 'calendar_not_found' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(m.id order by m.position, m.id), '{}')
  into old_ids
  from public.calendar_months m
  where m.calendar_id = target_calendar;

  select coalesce(array_agg((m ->> 'id')::bigint), '{}')
  into kept_ids
  from jsonb_array_elements(new_months) as m
  where m ->> 'id' is not null;

  -- Kept months must be this calendar's, once each
  if not (kept_ids <@ old_ids)
    or cardinality(kept_ids) <> (select count(distinct id) from unnest(kept_ids) as id) then
    raise exception 'unknown_month' using errcode = '22023';
  end if;

  select coalesce(jsonb_object_agg((array_position(old_ids, (m.value ->> 'id')::bigint) - 1)::text, m.ordinality - 1), '{}')
  into moved
  from jsonb_array_elements(new_months) with ordinality as m
  where m.value ->> 'id' is not null;

  select coalesce(array_agg((o.index - 1)::text), '{}')
  into removed
  from unnest(old_ids) with ordinality as o(id, index)
  where not (o.id = any(kept_ids));

  select coalesce(jsonb_object_agg((o.index - 1)::text, m.name), '{}')
  into removed_names
  from unnest(old_ids) with ordinality as o(id, index)
  join public.calendar_months m on m.id = o.id
  where not (o.id = any(kept_ids));

  if new_today is null and exists (
    select 1 from public.calendars c
    where c.id = target_calendar and c.today ->> 'month' = any(removed)
  ) then
    raise exception 'month_has_today' using errcode = '23503';
  end if;

  if new_eras is null and exists (
    select 1
    from public.calendars c
    cross join lateral jsonb_array_elements(c.eras) as era
    where c.id = target_calendar
      and (
        era -> 'start' ->> 'month' = any(removed)
        or era -> 'end' ->> 'month' = any(removed)
      )
  ) then
    raise exception 'month_has_era' using errcode = '23503';
  end if;

  -- Events in a deleted month are kept, orphaned: each of their dates in it gets month -1 (no
  -- month), and the month's name is kept for the GM to see the old date. This runs before the
  -- dates follow their months: that update only rewrites the months it moves, so it leaves -1.
  update public.calendar_events e set
    start_date = case
      when e.start_date ->> 'month' = any(removed)
        then jsonb_set(e.start_date::jsonb, '{month}', '-1')::json
      else e.start_date
    end,
    end_date = case
      when e.end_date ->> 'month' = any(removed)
        then jsonb_set(e.end_date::jsonb, '{month}', '-1')::json
      else e.end_date
    end,
    repeat = case
      when e.repeat -> 'until' ->> 'month' = any(removed)
        then jsonb_set(e.repeat, '{until,month}', '-1')
      else e.repeat
    end,
    removed_months = coalesce(e.removed_months, '{}')
      || case
        when e.start_date ->> 'month' = any(removed)
          then jsonb_build_object('startDate', removed_names ->> (e.start_date ->> 'month'))
        else '{}'
      end
      || case
        when e.end_date ->> 'month' = any(removed)
          then jsonb_build_object('endDate', removed_names ->> (e.end_date ->> 'month'))
        else '{}'
      end
      || case
        when e.repeat -> 'until' ->> 'month' = any(removed)
          then jsonb_build_object('repeatUntil', removed_names ->> (e.repeat -> 'until' ->> 'month'))
        else '{}'
      end,
    orphaned = true
  where e.calendar_id = target_calendar
    and (
      e.start_date ->> 'month' = any(removed)
      or e.end_date ->> 'month' = any(removed)
      or e.repeat -> 'until' ->> 'month' = any(removed)
    );

  -- Event dates follow their month, when any month moves
  if exists (select 1 from jsonb_each(moved) as kv where kv.key <> kv.value::text) then
    update public.calendar_events e set
      start_date = case
        when moved ? (e.start_date ->> 'month')
          then jsonb_set(e.start_date::jsonb, '{month}', moved -> (e.start_date ->> 'month'))::json
        else e.start_date
      end,
      end_date = case
        when moved ? (e.end_date ->> 'month')
          then jsonb_set(e.end_date::jsonb, '{month}', moved -> (e.end_date ->> 'month'))::json
        else e.end_date
      end,
      repeat = case
        when moved ? (e.repeat -> 'until' ->> 'month')
          then jsonb_set(e.repeat, '{until,month}', moved -> (e.repeat -> 'until' ->> 'month'))
        else e.repeat
      end
    where e.calendar_id = target_calendar;
  end if;

  if removed <> '{}' or exists (select 1 from jsonb_each(moved) as kv where kv.key <> kv.value::text) then
    perform private.move_character_dates(target_calendar, moved, removed);
  end if;

  delete from public.calendar_months m
  where m.calendar_id = target_calendar and not (m.id = any(kept_ids));

  update public.calendar_months m set
    name = n.value ->> 'name',
    days = (n.value ->> 'days')::int,
    kind = coalesce(n.value ->> 'kind', 'month'),
    in_week = coalesce((n.value ->> 'in_week')::boolean, true),
    position = n.ordinality - 1
  from jsonb_array_elements(new_months) with ordinality as n
  where m.id = (n.value ->> 'id')::bigint and m.calendar_id = target_calendar;

  insert into public.calendar_months (name, days, kind, in_week, position, calendar_id)
  select
    n.value ->> 'name',
    (n.value ->> 'days')::int,
    coalesce(n.value ->> 'kind', 'month'),
    coalesce((n.value ->> 'in_week')::boolean, true),
    n.ordinality - 1,
    target_calendar
  from jsonb_array_elements(new_months) with ordinality as n
  where n.value ->> 'id' is null;

  update public.calendars c set
    leap_rules = new_leap_rules,
    seasons = coalesce(new_seasons, c.seasons),
    eras = coalesce(new_eras, (
      select coalesce(jsonb_agg(
        case
          when moved_start.era ? 'end' and moved ? (moved_start.era -> 'end' ->> 'month')
            then jsonb_set(moved_start.era, '{end,month}', moved -> (moved_start.era -> 'end' ->> 'month'))
          else moved_start.era
        end
        order by stored.ord
      ), '[]'::jsonb)
      from jsonb_array_elements(c.eras) with ordinality as stored(era, ord)
      cross join lateral (
        select case
          when moved ? (stored.era -> 'start' ->> 'month')
            then jsonb_set(stored.era, '{start,month}', moved -> (stored.era -> 'start' ->> 'month'))
          else stored.era
        end as era
      ) as moved_start
    )),
    today = case
      when new_today is not null then new_today
      when moved ? (c.today ->> 'month')
        then jsonb_set(c.today::jsonb, '{month}', moved -> (c.today ->> 'month'))::json
      else c.today
    end
  where c.id = target_calendar;
end
$$;
