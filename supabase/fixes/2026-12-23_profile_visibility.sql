/**
 * Who can be seen, for databases created before 2026-12-23: people no longer change their row in
 * public.users (its username is the e-mail address moderators see), and one function says whether
 * an account has a public profile, for the policy and for moderators.
 * Same definitions as supabase/migrations/02_users_and_roles.sql, 03_worlds.sql and
 * 07_moderation.sql.
 * Safe to run more than once, as the postgres user, with psql, after 2026-12-23_account_bans.sql.
 * Run it again if that script is run again later: it holds an older version of the profile policy.
 */
begin;

drop policy if exists "Allow individual update access" on public.users;

create or replace function private.has_public_profile(account uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not public.is_account_closing(account)
    and not private.is_account_banned(account)
    and (
      exists (select 1 from public.profiles p where p.user_id = account and p.name is not null)
      or exists (
        select 1 from public.worlds w
        where w.gm_id = account and w.state = 'published' and w.moderation_hidden_at is null
      )
    )
$$;

drop policy if exists "Allow public access to profiles" on public.profiles;
create policy "Allow public access to profiles" on public.profiles
  for select to anon, authenticated using ( private.has_public_profile(user_id) );

create or replace function public.has_public_profile(public.users)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case when public.can_moderate() then private.has_public_profile($1.id) end
$$;

commit;
