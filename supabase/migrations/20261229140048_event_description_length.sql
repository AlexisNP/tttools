alter table public.calendar_events
  drop constraint calendar_events_maxlen_check,
  add constraint calendar_events_maxlen_check check (
    char_length(title) <= 120
    and (description is null or char_length(description) <= 2400)
    and (location is null or char_length(location) <= 160)
  );
