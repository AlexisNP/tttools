/**
 * Live updates of the moderation dashboard, for databases created before 2026-12-22: reports
 * and the moderation history join the tables sent in real time.
 * Same definitions as supabase/migrations/07_moderation.sql.
 * Safe to run more than once, in the SQL editor, after the four 2026-12-20 scripts.
 */
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'content_reports'
  ) then
    alter publication supabase_realtime add table public.content_reports;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'moderation_actions'
  ) then
    alter publication supabase_realtime add table public.moderation_actions;
  end if;
end;
$$;
