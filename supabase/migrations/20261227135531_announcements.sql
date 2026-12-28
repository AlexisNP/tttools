insert into public.role_permissions (role, permission) values
  ('admin', 'announcements.publish'),
  ('sa', 'announcements.publish')
on conflict do nothing;

create table public.announcements (
  id              bigint generated always as identity primary key,
  text_fr         text not null,
  text_en         text not null,
  published_at    timestamptz not null default now(),
  ends_at         timestamptz,
  constraint announcements_text_check check (
    char_length(text_fr) between 1 and 4000 and char_length(text_en) between 1 and 4000
  ),
  constraint announcements_end_check check (ends_at > published_at)
);
create unique index announcements_only_one on public.announcements ((true));
alter table public.announcements enable row level security;
revoke all on public.announcements from anon, authenticated;
grant select on public.announcements to anon, authenticated;
grant insert (text_fr, text_en, ends_at), delete on public.announcements to authenticated;

create policy "Allow everyone to read the current announcement" on public.announcements
  for select to anon, authenticated using ( ends_at is null or ends_at > now() );
create policy "Allow admins to publish announcements" on public.announcements
  for insert to authenticated with check ( (select public.authorize('announcements.publish')) );
create policy "Allow admins to remove announcements" on public.announcements
  for delete to authenticated using ( (select public.authorize('announcements.publish')) );
create policy "Banned accounts cannot post" on public.announcements
  as restrictive for all to authenticated using (true) with check ( (select public.can_post()) );

create function public.publish_announcement(new_text_fr text, new_text_en text, duration_hours int default null)
returns public.announcements
language plpgsql
security invoker
set search_path = ''
as $$
declare
  published public.announcements;
begin
  if not public.authorize('announcements.publish') then
    raise exception 'admins_only' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('public.announcements'));
  delete from public.announcements where true;
  insert into public.announcements (text_fr, text_en, ends_at)
  values (new_text_fr, new_text_en, now() + make_interval(hours => duration_hours))
  returning * into published;
  return published;
end;
$$;
revoke execute on function public.publish_announcement from public, anon;
