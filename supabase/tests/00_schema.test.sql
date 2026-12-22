-- Run with `pnpm test:db` (needs `supabase start`, which provides pgTAP). Each file runs in a rolled-back transaction.
begin;

select plan(3);

select has_table('public', 'calendars', 'calendars table exists');
select has_function('public', 'custom_access_token_hook', array['jsonb'], 'JWT role hook exists');
select policies_are(
  'public', 'calendar_event_categories',
  array[
    'Allow anonymous access to published event categories',
    'Allow GMs to see their events categories',
    'Allow GMs to add new events categories',
    'Allow GMs to update their events categories',
    'Allow GMs to delete their events categories',
    'Banned accounts cannot post'
  ],
  'event categories have exactly the expected policies'
);

select * from finish();
rollback;
