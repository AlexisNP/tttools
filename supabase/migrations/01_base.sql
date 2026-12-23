/**
 * BASE
 * Extensions and enum types shared by every other migration.
 * (Started from https://github.com/supabase/supabase/tree/master/examples/slack-clone/nextjs-slack-clone)
 */
alter default privileges for role postgres in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on functions to anon, authenticated, service_role;

create extension if not exists moddatetime schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

-- Custom types
create type public.app_permission as enum ('events.see.hidden', 'users.ban', 'users.ban.temporary', 'content.moderate');
create type public.app_role as enum ('sa', 'admin', 'moderator', 'user');
create type public.app_colors as enum ('red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'black', 'white');

create type public.world_state as enum ('published', 'draft', 'archived');
create type public.calendar_state as enum ('published', 'draft', 'archived');
create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.report_target as enum ('world', 'calendar', 'event', 'account');
create type public.report_reason as enum (
  'spam', 'hateful', 'sexual', 'violent', 'illegal', 'copyright', 'personal_data', 'other',
  'insults', 'harassment', 'threats', 'impersonation',
  'racism', 'antisemitism', 'homophobia', 'transphobia', 'misogyny', 'extremism'
);
create type public.report_status as enum ('open', 'resolved', 'dismissed');
create type public.moderation_action as enum ('approve', 'reject', 'hide', 'restore', 'dismiss', 'request_review', 'remove_name', 'ban', 'unban');

create schema private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;
