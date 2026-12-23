/**
 * World landscapes, for databases created before 2026-12-23: the `scene` column of worlds and
 * its check. Same definitions as supabase/migrations/03_worlds.sql. Existing worlds get the pines.
 * Safe to run more than once, as the postgres user, with psql, after 2026-12-23_unused_notes.sql.
 */
begin;

alter table public.worlds add column if not exists scene text not null default 'pines';
comment on column public.worlds.scene is
  'Landscape drawn on the cards and the page of the world.';
alter table public.worlds drop constraint if exists worlds_scene_check;
alter table public.worlds add constraint worlds_scene_check
  check (scene in ('pines', 'moon', 'stones', 'tide', 'dunes', 'camp', 'town'));

commit;
