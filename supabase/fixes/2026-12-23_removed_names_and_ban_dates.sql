/**
 * Two rules of moderation, for databases created before 2026-12-23: people cannot take back a
 * public name a moderator removed, and correcting a ban keeps its dates unless its duration
 * changes.
 * Same definitions as supabase/migrations/02_users_and_roles.sql and 07_moderation.sql.
 * Safe to run more than once, as the postgres user, with psql, after 2026-12-23_account_bans.sql.
 * Run it again if that script or 2026-12-22_profiles_and_reports.sql is run again later: they hold
 * older versions of these functions.
 */
begin;

create or replace function private.is_removed_name(account uuid, new_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.moderation_actions m
    where m.owner_id = account and m.action = 'remove_name'
      and lower(regexp_replace(m.note, '\s', '', 'g')) = lower(regexp_replace(new_name, '\s', '', 'g'))
  )
$$;

create or replace function public.track_removed_name()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.name is not null then
    if new.name is distinct from old.name and private.is_removed_name(new.user_id, new.name) then
      raise exception 'name_removed' using errcode = '22023';
    end if;
    new.name_removed_at := null;
  elsif old.name is not null and new.user_id is distinct from auth.uid() then
    new.name_removed_at := now();
  end if;
  return new;
end;
$$;

create or replace function public.ban_account(
  account uuid,
  chosen_reasons public.report_reason[],
  days int,
  ban_note text default null
)
returns public.moderation_actions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_ban public.account_bans;
  result public.moderation_actions;
  since timestamptz := now();
  until timestamptz := now() + make_interval(days => days);
begin
  if not public.authorize('users.ban.temporary') then
    raise exception 'moderation_only' using errcode = '42501';
  end if;
  if days not between 1 and public.max_ban_days() then
    raise exception 'duration_not_allowed' using errcode = '22023';
  end if;
  chosen_reasons := array(select distinct r from unnest(chosen_reasons) r order by r);
  if not public.valid_ban_reasons(chosen_reasons) then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  ban_note := nullif(btrim(ban_note), '');
  if chosen_reasons <> array['spam']::public.report_reason[] and ban_note is null then
    raise exception 'note_required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.users u where u.id = account) then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if account = auth.uid() then
    raise exception 'own_account' using errcode = '22023';
  end if;
  if private.is_staff(account) then
    raise exception 'staff_account' using errcode = '22023';
  end if;
  select * into current_ban from public.account_bans b
  where b.user_id = account and (b.expires_at is null or b.expires_at > now());
  if found then
    if current_ban.expires_at is null and not public.authorize('users.ban') then
      raise exception 'admins_only' using errcode = '42501';
    end if;
    if current_ban.expires_at is not distinct from current_ban.created_at + make_interval(days => days) then
      since := current_ban.created_at;
      until := current_ban.expires_at;
    end if;
  end if;
  if days is null and not public.authorize('users.ban') then
    raise exception 'admins_only' using errcode = '42501';
  end if;

  insert into public.account_bans (user_id, reasons, note, expires_at, created_at)
  values (account, chosen_reasons, ban_note, until, since)
  on conflict (user_id) do update set
    reasons = excluded.reasons, note = excluded.note,
    expires_at = excluded.expires_at, created_at = excluded.created_at;

  update public.content_reports r set
    status = 'resolved', resolved_at = now(), resolved_by = auth.uid()
  where r.target = 'account' and r.owner_id = account and r.status = 'open';

  insert into public.moderation_actions (action, target, owner_id, note, ban_reasons, ban_expires_at)
  values ('ban', 'account', account, ban_note, chosen_reasons, until)
  returning * into result;
  return result;
end;
$$;

commit;
