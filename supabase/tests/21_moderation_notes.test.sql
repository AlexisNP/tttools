begin;
select no_plan();
create function pg_temp.as_user(uid uuid, user_role text default 'user') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'user_role', user_role)::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  execute 'set local role anon';
end $$;
create function pg_temp.as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000d001', 'gm@test.local'),
  ('00000000-0000-0000-0000-00000000d002', 'other@test.local'),
  ('00000000-0000-0000-0000-00000000d003', 'moderator@test.local');
insert into public.worlds (id, name, gm_id, state) values
  (9701, 'World', '00000000-0000-0000-0000-00000000d001', 'published'),
  (9702, 'Hidden world', '00000000-0000-0000-0000-00000000d001', 'published');
insert into public.calendars (id, name, world_id, today, state) values
  (9711, 'Calendar', 9701, '{"day":1,"month":0,"year":1}', 'published'),
  (9712, 'Second calendar', 9701, '{"day":1,"month":0,"year":1}', 'published');
insert into public.calendar_events (id, title, start_date, calendar_id) values
  (9715, 'Event', '{"day":1,"month":0,"year":1}', 9711);
insert into public.characters (id, name, world_id, hidden) values (9716, 'Character', 9701, false);

select pg_temp.as_user('00000000-0000-0000-0000-00000000d003', 'moderator');
select public.moderate('world', 9702, 'hide', 'World note');
select public.moderate('calendar', 9711, 'reject', 'Calendar note');
select public.moderate('event', 9715, 'hide', 'Event note');
select public.moderate('character', 9716, 'hide', 'Character note');
select results_eq($$ select note from public.moderation_notes order by note $$, array['Calendar note', 'Character note', 'Event note', 'World note'], 'moderators read the notes');
select pg_temp.as_anon();
select is_empty('select id from public.moderation_notes', 'visitors read no note');
select is((select public.moderation(c) from public.calendars c where id = 9711), null, 'nor through the calendar');
select isnt_empty($$ select id from public.calendars where id = 9711 and review_status = 'rejected' $$, 'the refused calendar stays public');
select pg_temp.as_user('00000000-0000-0000-0000-00000000d002');
select is_empty('select id from public.moderation_notes', 'nor do other people');
select pg_temp.as_user('00000000-0000-0000-0000-00000000d001');
select results_eq($$ select note from public.moderation_notes order by note $$, array['Calendar note', 'Character note', 'Event note', 'World note'], 'the owner reads the notes on their content');
select results_eq($$ select public.moderation(w) ->> 'note' from public.worlds w where id = 9702 union all select public.moderation(c) ->> 'note' from public.calendars c where id = 9711 union all select public.moderation(e) ->> 'note' from public.calendar_events e where id = 9715 union all select public.moderation(x) ->> 'note' from public.characters x where id = 9716 $$, array['World note', 'Calendar note', 'Event note', 'Character note'], 'and finds them where the app reads them');
select throws_ok($$ insert into public.moderation_notes (calendar_id, note) values (9712, 'Mine') $$, '42501', null, 'the owner writes none');
select results_eq($$ with d as (delete from public.moderation_notes returning 1) select count(*)::int from d $$, array[0], 'and deletes none');
select is_empty('select id from public.moderation_actions', 'the owner does not see who decided');
select is((public.request_review('calendar', 9711)).action::text, 'request_review', 'the owner still asks for a review');
select results_eq($$ select count(*)::int from jsonb_path_query(public.export_account(), 'strict $.**.moderation_note') n where n <> 'null' $$, array[4], 'the export holds the notes');
select pg_temp.as_user('00000000-0000-0000-0000-00000000d003', 'moderator');
select public.moderate('calendar', 9711, 'hide', 'Second note');
select results_eq($$ select note from public.moderation_notes where calendar_id = 9711 $$, array['Second note'], 'a new note replaces the old one');
select public.moderate('calendar', 9711, 'restore');
select results_eq($$ select note from public.moderation_notes where calendar_id = 9711 $$, array['Second note'], 'a restored calendar still refused keeps its note');
select public.moderate('calendar', 9711, 'approve');
select is_empty($$ select id from public.moderation_notes where calendar_id = 9711 $$, 'an approval clears it');
select public.moderate('event', 9715, 'restore');
select is_empty($$ select id from public.moderation_notes where event_id = 9715 $$, 'so does restoring an event');
select public.moderate('character', 9716, 'restore');
select is_empty($$ select id from public.moderation_notes where character_id = 9716 $$, 'or a character');
select throws_ok($$ update public.calendars set moderation_note = 'Old way' where id = 9711 $$, '42501', null, 'the old column is no longer written');
select pg_temp.as_admin();
delete from public.worlds where id = 9702;
select is_empty('select id from public.moderation_notes', 'notes go with their content');
select is_empty('select id from public.calendars where reviewed_by is not null', 'calendars do not name their reviewer');
select * from finish();
rollback;
