/**
 * Removing a name, dismissing the reports on an account and lifting a ban take no note any more,
 * for databases created before 2026-12-23: nothing ever sent one.
 * Same definitions as supabase/migrations/07_moderation.sql.
 * Safe to run more than once, as the postgres user, with psql, after 2026-12-23_single_rules.sql.
 * Run it again if an older script is run again later: they add the older versions back.
 */
begin;

drop function if exists public.moderate_account(uuid, public.moderation_action, text);
drop function if exists public.unban_account(uuid, text);

create or replace function public.moderate_account(account uuid, chosen_action public.moderation_action)
returns public.moderation_actions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  removed text;
  result public.moderation_actions;
begin
  if not public.can_moderate() then
    raise exception 'moderation_only' using errcode = '42501';
  end if;
  if chosen_action not in ('dismiss', 'remove_name') then
    raise exception 'action_not_allowed' using errcode = '22023';
  end if;
  if account = auth.uid() then
    raise exception 'own_account' using errcode = '22023';
  end if;
  select p.name into removed from public.profiles p where p.user_id = account;
  if not found then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;

  if chosen_action = 'remove_name' then
    if removed is null then
      raise exception 'no_public_name' using errcode = '22023';
    end if;
    update public.profiles p set name = null where p.user_id = account;
  elsif not exists (
    select 1 from public.content_reports r
    where r.target = 'account' and r.owner_id = account and r.status = 'open'
  ) then
    raise exception 'no_open_report' using errcode = '22023';
  end if;

  update public.content_reports r set
    status = case when chosen_action = 'dismiss' then 'dismissed' else 'resolved' end::public.report_status,
    resolved_at = now(),
    resolved_by = auth.uid()
  where r.target = 'account' and r.owner_id = account and r.status = 'open';

  insert into public.moderation_actions (action, target, owner_id, removed_name)
  values (chosen_action, 'account', account,
    case when chosen_action = 'remove_name' then removed end)
  returning * into result;
  return result;
end;
$$;

create or replace function public.unban_account(account uuid)
returns public.moderation_actions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  result public.moderation_actions;
  until timestamptz;
begin
  if not public.authorize('users.ban.temporary') then
    raise exception 'moderation_only' using errcode = '42501';
  end if;
  if account = auth.uid() then
    raise exception 'own_account' using errcode = '22023';
  end if;
  select b.expires_at into until from public.account_bans b
  where b.user_id = account and public.is_active(b);
  if not found then
    raise exception 'not_banned' using errcode = '22023';
  end if;
  if until is null and not public.authorize('users.ban') then
    raise exception 'admins_only' using errcode = '42501';
  end if;

  delete from public.account_bans b where b.user_id = account;
  insert into public.moderation_actions (action, target, owner_id)
  values ('unban', 'account', account)
  returning * into result;
  return result;
end;
$$;

revoke execute on function public.moderate_account, public.unban_account from public, anon;

commit;
