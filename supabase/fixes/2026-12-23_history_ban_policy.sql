/**
 * Banned accounts can no longer write to the moderation history, for databases created before
 * 2026-12-23: a banned owner could still add review requests to it directly.
 * Same definition as supabase/migrations/07_moderation.sql.
 * Safe to run more than once, as the postgres user, with psql, after 2026-12-23_account_bans.sql.
 */
begin;

drop policy if exists "Banned accounts cannot post" on public.moderation_actions;
create policy "Banned accounts cannot post" on public.moderation_actions
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

commit;
