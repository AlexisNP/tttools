/**
 * BASE
 * Extensions and enum types shared by every other migration.
 * (Started from https://github.com/supabase/supabase/tree/master/examples/slack-clone/nextjs-slack-clone)
 */
create extension if not exists moddatetime schema extensions;

-- Custom types
create type public.app_permission as enum ('events.see.hidden', 'users.ban', 'content.moderate');
create type public.app_role as enum ('sa', 'admin', 'moderator', 'user');
create type public.app_colors as enum ('red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'black', 'white');

create type public.world_state as enum ('published', 'draft', 'archived');
create type public.calendar_state as enum ('published', 'draft', 'archived');
create type public.review_status as enum ('pending', 'approved', 'rejected');
