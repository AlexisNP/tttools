do $seed$
declare
  new_world bigint;
  new_calendar bigint;
begin
  insert into public.worlds (name, description, color, state)
  values ('Demo world', 'Ready-made calendars, to try the app with.', 'emerald', 'published')
  returning id into new_world;

  insert into public.calendars
    (name, color, state, list_on_explore, today, weekdays, week_start, leap_rules, seasons, eras, review_status, reviewed_at, world_id)
  values (
    'Gregorian calendar', 'sky', 'published', true,
    '{"day":23,"month":11,"year":2026}',
    '["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]', 5,
    '[{"month":1,"days":1,"every":4,"offset":0},{"month":1,"days":-1,"every":100,"offset":0},{"month":1,"days":1,"every":400,"offset":0}]',
    '[{"name":"Spring","month":2,"day":20,"color":"green"},{"name":"Summer","month":5,"day":21,"color":"yellow"},{"name":"Autumn","month":8,"day":22,"color":"orange"},{"name":"Winter","month":11,"day":21,"color":"sky"}]',
    '[]',
    'approved', now(), new_world
  )
  returning id into new_calendar;

  insert into public.calendar_months (name, days, position, kind, in_week, calendar_id) values
    ('January', 31, 0, 'month', true, new_calendar),
    ('February', 28, 1, 'month', true, new_calendar),
    ('March', 31, 2, 'month', true, new_calendar),
    ('April', 30, 3, 'month', true, new_calendar),
    ('May', 31, 4, 'month', true, new_calendar),
    ('June', 30, 5, 'month', true, new_calendar),
    ('July', 31, 6, 'month', true, new_calendar),
    ('August', 31, 7, 'month', true, new_calendar),
    ('September', 30, 8, 'month', true, new_calendar),
    ('October', 31, 9, 'month', true, new_calendar),
    ('November', 30, 10, 'month', true, new_calendar),
    ('December', 31, 11, 'month', true, new_calendar);

  insert into public.calendar_moons (name, cycle, shift, rounding, color, shadow_color, hidden, calendar_id) values
    ('Moon', 29.53, 23, 'round', '#fefce8', '#334155', false, new_calendar);

  insert into public.calendar_event_categories (name, color, hidden, calendar_id) values
    ('Holidays', 'lime', false, new_calendar),
    ('History', 'amber', false, new_calendar),
    ('Sky', 'indigo', false, new_calendar),
    ('GM notes', 'black', true, new_calendar);

  insert into public.calendar_events (title, description, location, start_date, end_date, repeat, hidden, category, calendar_id) values
    ('New Year''s Day', '<p>The first day of the year, often greeted with fireworks at midnight and good resolutions in the morning.</p>', null, '{"day":1,"month":0,"year":1583}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('International Women''s Day', '<p>A day for women''s rights, celebrated by the United Nations since 1975.</p>', null, '{"day":8,"month":2,"year":1975}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Earth Day', '<p>First held in the United States in 1970, now a day for the environment around the world.</p>', null, '{"day":22,"month":3,"year":1970}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('International Workers'' Day', '<p>Workers march for their rights on this day, in many countries since 1890.</p>', null, '{"day":1,"month":4,"year":1890}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Human Rights Day', '<p>The anniversary of the Universal Declaration of Human Rights, adopted by the United Nations on 10 December 1948.</p>', null, '{"day":10,"month":11,"year":1950}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Christmas', '<p>The Christian feast of the birth of Jesus, first recorded in Rome in 336, and a family holiday for many.</p>', null, '{"day":25,"month":11,"year":1583}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Gregorian calendar adopted', '<p>Pope Gregory XIII''s calendar replaces the Julian one in a few Catholic countries. The day after 4 October is 15 October.</p>', null, '{"day":15,"month":9,"year":1582}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Storming of the Bastille', '<p>Parisians take the royal fortress, a prison. The French Revolution has begun.</p>', 'Paris', '{"day":14,"month":6,"year":1789}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('First powered flight', '<p>Orville Wright flies 37 metres in 12 seconds, in a plane he built with his brother Wilbur.</p>', 'Kitty Hawk', '{"day":17,"month":11,"year":1903}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('End of the war in Europe', '<p>Germany''s surrender takes effect. The Second World War is over in Europe.</p>', null, '{"day":8,"month":4,"year":1945}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Apollo 11', '<p>Three astronauts fly to the Moon and back. Neil Armstrong and Buzz Aldrin land on it on 20 July.</p>', 'Sea of Tranquillity', '{"day":16,"month":6,"year":1969}', '{"day":24,"month":6,"year":1969}', null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Fall of the Berlin Wall', '<p>The border opens, and Berliners start taking down the wall that had split their city for 28 years.</p>', 'Berlin', '{"day":9,"month":10,"year":1989}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Halley''s Comet', '<p>The comet passes closest to the Sun, as it does every 75 years or so.</p>', null, '{"day":9,"month":1,"year":1986}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Sky'), new_calendar),
    ('Total solar eclipse', '<p>The Moon hides the Sun over Greenland, Iceland and Spain.</p>', null, '{"day":12,"month":7,"year":2026}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Sky'), new_calendar),
    ('Total solar eclipse', '<p>Over six minutes of darkness in places, from Spain and North Africa to Egypt.</p>', null, '{"day":2,"month":7,"year":2027}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Sky'), new_calendar),
    ('Halley''s Comet returns', '<p>Its next closest pass to the Sun, as astronomers predict it.</p>', null, '{"day":28,"month":6,"year":2061}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Sky'), new_calendar),
    ('Session 1', '<p>The first session of your campaign. This event and its category are private. You can keep your notes here, and no one else sees them.</p>', null, '{"day":23,"month":11,"year":2026}', null, null, true, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'GM notes'), new_calendar);

  insert into public.calendars
    (name, color, state, list_on_explore, today, weekdays, week_start, leap_rules, seasons, eras, review_status, reviewed_at, world_id)
  values (
    'French Republican calendar', 'red', 'published', true,
    '{"day":3,"month":3,"year":235}',
    '["Primidi","Duodi","Tridi","Quartidi","Quintidi","Sextidi","Septidi","Octidi","Nonidi","Décadi"]', 0,
    '[{"month":12,"days":1,"every":4,"offset":3},{"month":12,"days":-1,"every":100,"offset":3},{"month":12,"days":1,"every":400,"offset":3}]',
    '[{"name":"Spring","month":6,"color":"green"},{"name":"Summer","month":9,"color":"yellow"},{"name":"Autumn","month":0,"color":"orange"},{"name":"Winter","month":3,"color":"sky"}]',
    '[]',
    'approved', now(), new_world
  )
  returning id into new_calendar;

  insert into public.calendar_months (name, days, position, kind, in_week, calendar_id) values
    ('Vendémiaire', 30, 0, 'month', true, new_calendar),
    ('Brumaire', 30, 1, 'month', true, new_calendar),
    ('Frimaire', 30, 2, 'month', true, new_calendar),
    ('Nivôse', 30, 3, 'month', true, new_calendar),
    ('Pluviôse', 30, 4, 'month', true, new_calendar),
    ('Ventôse', 30, 5, 'month', true, new_calendar),
    ('Germinal', 30, 6, 'month', true, new_calendar),
    ('Floréal', 30, 7, 'month', true, new_calendar),
    ('Prairial', 30, 8, 'month', true, new_calendar),
    ('Messidor', 30, 9, 'month', true, new_calendar),
    ('Thermidor', 30, 10, 'month', true, new_calendar),
    ('Fructidor', 30, 11, 'month', true, new_calendar),
    ('Sansculottides', 5, 12, 'extra', false, new_calendar);

  insert into public.calendar_event_categories (name, color, hidden, calendar_id) values
    ('Festivals', 'rose', false, new_calendar),
    ('History', 'blue', false, new_calendar),
    ('GM notes', 'black', true, new_calendar);

  insert into public.calendar_events (title, description, location, start_date, end_date, repeat, hidden, category, calendar_id) values
    ('New Year''s Day', '<p>The year begins on the autumn equinox, as year I of the Republic did on 22 September 1792.</p>', null, '{"day":1,"month":0,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Fête de la Vertu', '<p>The first complementary day celebrates virtue.</p>', null, '{"day":1,"month":12,"year":2}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Fête du Génie', '<p>The second celebrates genius: the arts, sciences and inventions.</p>', null, '{"day":2,"month":12,"year":2}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Fête du Travail', '<p>The third celebrates labour.</p>', null, '{"day":3,"month":12,"year":2}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Fête de l''Opinion', '<p>The fourth celebrates opinion. People may speak freely, even mockingly, of those in office.</p>', null, '{"day":4,"month":12,"year":2}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Fête des Récompenses', '<p>The fifth celebrates rewards. The nation honours those who served it.</p>', null, '{"day":5,"month":12,"year":2}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Fête de la Révolution', '<p>In leap years only, a sixth day celebrates the Revolution.</p>', null, '{"day":6,"month":12,"year":3}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Execution of Louis XVI', '<p>The former king is guillotined, after his trial by the Convention.</p>', 'Paris', '{"day":2,"month":4,"year":1}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Calendar adopted', '<p>The Convention adopts this calendar, whose years count from the Republic''s first day.</p>', null, '{"day":14,"month":0,"year":2}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Fête de l''Être suprême', '<p>Robespierre leads a grand festival of the new civic religion in Paris.</p>', 'Paris', '{"day":20,"month":8,"year":2}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Fall of Robespierre', '<p>The Convention turns on Robespierre, arrested on 9 Thermidor and guillotined the next day.</p>', 'Paris', '{"day":9,"month":10,"year":2}', '{"day":10,"month":10,"year":2}', null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Royalist insurrection', '<p>General Bonaparte puts down a royalist uprising in Paris with cannon fire.</p>', 'Paris', '{"day":13,"month":0,"year":4}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Coup of 18 Brumaire', '<p>Napoleon Bonaparte overthrows the Directory, and soon rules as First Consul.</p>', null, '{"day":18,"month":1,"year":8}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Coronation of Napoleon', '<p>Napoleon crowns himself Emperor of the French.</p>', 'Notre-Dame de Paris', '{"day":11,"month":2,"year":13}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Back to the Gregorian calendar', '<p>The Empire drops this calendar. After 10 Nivôse XIV comes 1 January 1806.</p>', null, '{"day":11,"month":3,"year":14}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Session 1', '<p>The first session of your campaign. This event and its category are private. You can keep your notes here, and no one else sees them.</p>', null, '{"day":3,"month":3,"year":235}', null, null, true, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'GM notes'), new_calendar);

  insert into public.calendars
    (name, color, state, list_on_explore, today, weekdays, week_start, leap_rules, seasons, eras, review_status, reviewed_at, world_id)
  values (
    'Calendar of Exandria', 'violet', 'published', true,
    '{"day":1,"month":0,"year":836}',
    '["Miresen","Grissen","Whelsen","Conthsen","Folsen","Yulisen","Da''leysen"]', 0,
    '[]',
    '[{"name":"Spring","month":2,"day":13,"color":"green"},{"name":"Summer","month":4,"day":26,"color":"yellow"},{"name":"Autumn","month":7,"day":3,"color":"orange"},{"name":"Winter","month":10,"day":2,"color":"sky"}]',
    '[{"name":"Post-Divergence","acronym":"P.D.","start":{"day":1,"month":0,"year":0},"resetYears":false,"endsYear":false}]',
    'approved', now(), new_world
  )
  returning id into new_calendar;

  insert into public.calendar_months (name, days, position, kind, in_week, calendar_id) values
    ('Horisal', 29, 0, 'month', true, new_calendar),
    ('Misuthar', 30, 1, 'month', true, new_calendar),
    ('Dualahei', 30, 2, 'month', true, new_calendar),
    ('Thunsheer', 31, 3, 'month', true, new_calendar),
    ('Unndilar', 28, 4, 'month', true, new_calendar),
    ('Brussendar', 31, 5, 'month', true, new_calendar),
    ('Sydenstar', 32, 6, 'month', true, new_calendar),
    ('Fessuran', 29, 7, 'month', true, new_calendar),
    ('Quen''pillar', 27, 8, 'month', true, new_calendar),
    ('Cuersaar', 29, 9, 'month', true, new_calendar),
    ('Duscar', 32, 10, 'month', true, new_calendar);

  insert into public.calendar_moons (name, cycle, shift, rounding, color, shadow_color, hidden, calendar_id) values
    ('Catha', 33, 0, 'round', '#f1f5f9', '#334155', false, new_calendar),
    ('Ruidus', 120, 0, 'round', '#dc2626', '#450a0a', true, new_calendar);

  insert into public.calendar_event_categories (name, color, hidden, calendar_id) values
    ('Holy days', 'amber', false, new_calendar),
    ('Seasons', 'green', false, new_calendar),
    ('Festivals', 'sky', false, new_calendar),
    ('GM notes', 'black', true, new_calendar);

  insert into public.calendar_events (title, description, location, start_date, end_date, repeat, hidden, category, calendar_id) values
    ('New Dawn', '<p>The first day of the year, holy to Avandra, the Changebringer. Emon greets it with a midnight feast and a play about the year gone by.</p>', null, '{"day":1,"month":0,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Day of Challenging', '<p>Kord''s holy day. Crowds fill the Stormlord''s temples to cheer on the champions of the Godsbrawl.</p>', null, '{"day":7,"month":1,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Renewal Festival', '<p>The first day of spring, with fresh food, music and games.</p>', null, '{"day":13,"month":2,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Seasons'), new_calendar),
    ('Wild''s Grandeur', '<p>Melora''s holy day, at the height of spring. People journey to a place of great natural beauty, or plant trees.</p>', null, '{"day":20,"month":2,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Deep Solace', '<p>Moradin''s holy day. The devout meditate alone on family, while dwarven cities feast and drink all day.</p>', null, '{"day":8,"month":4,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Zenith', '<p>Summer begins at high noon, with games, displays of magic and fireworks.</p>', null, '{"day":26,"month":4,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Seasons'), new_calendar),
    ('Elvendawn', '<p>Also called Midsummer. Corellon''s holy day marks the elves'' first coming from the Feywild. In Syngorn, small doors open onto it.</p>', null, '{"day":20,"month":5,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Highsummer', '<p>Pelor''s holy day, at the height of summer. Emon gives gifts and feasts for a whole week.</p>', null, '{"day":15,"month":6,"year":0}', '{"day":21,"month":6,"year":0}', '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Harvest''s Close', '<p>Autumn begins, with feasts in the countryside and carnivals in the cities.</p>', null, '{"day":3,"month":7,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Seasons'), new_calendar),
    ('Civilization''s Dawn', '<p>Erathis''s holy day, at the height of autumn. Emon lights a great bonfire in each neighbourhood, to dance and give gifts around.</p>', null, '{"day":22,"month":8,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Night of Ascension', '<p>The Raven Queen''s holy day, for her rise to godhood. Her followers honour the dead with cheer rather than grief.</p>', null, '{"day":13,"month":9,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Barren Eve', '<p>Winter begins on the longest night of the year. In Wildemount, candles burn for those lost to war.</p>', null, '{"day":2,"month":10,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Seasons'), new_calendar),
    ('Embertide', '<p>Bahamut''s holy day, in solemn memory of those who fell defending others.</p>', null, '{"day":5,"month":10,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holy days'), new_calendar),
    ('Day of Heart and Hearth', '<p>Kept in parts of Wildemount, first out in the snow, then indoors with family.</p>', null, '{"day":16,"month":10,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Winter''s Crest', '<p>Tal''Dorei celebrates its freedom from Errevon the Rimelord with music everywhere, gifts and decorated trees. The barrier between planes is at its thinnest.</p>', null, '{"day":20,"month":10,"year":0}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Session 1', '<p>The first session of your campaign. This event and its category are private. You can keep your notes here, and no one else sees them.</p>', null, '{"day":1,"month":0,"year":836}', null, null, true, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'GM notes'), new_calendar);

  insert into public.calendars
    (name, color, state, list_on_explore, today, weekdays, week_start, leap_rules, seasons, eras, review_status, reviewed_at, world_id)
  values (
    'Calendar of Harptos', 'amber', 'published', true,
    '{"day":1,"month":0,"year":1492}',
    '["First day","Second day","Third day","Fourth day","Fifth day","Sixth day","Seventh day","Eighth day","Ninth day","Tenth day"]', 0,
    '[{"month":10,"days":1,"every":4,"offset":0}]',
    '[{"name":"Spring","month":3,"day":19,"color":"green"},{"name":"Summer","month":7,"day":20,"color":"yellow"},{"name":"Autumn","month":12,"day":21,"color":"orange"},{"name":"Winter","month":17,"day":20,"color":"sky"}]',
    '[{"name":"Dalereckoning","acronym":"DR","start":{"day":1,"month":0,"year":1},"resetYears":false,"endsYear":false}]',
    'approved', now(), new_world
  )
  returning id into new_calendar;

  insert into public.calendar_months (name, days, position, kind, in_week, calendar_id) values
    ('Hammer', 30, 0, 'month', true, new_calendar),
    ('Midwinter', 1, 1, 'extra', false, new_calendar),
    ('Alturiak', 30, 2, 'month', true, new_calendar),
    ('Ches', 30, 3, 'month', true, new_calendar),
    ('Tarsakh', 30, 4, 'month', true, new_calendar),
    ('Greengrass', 1, 5, 'extra', false, new_calendar),
    ('Mirtul', 30, 6, 'month', true, new_calendar),
    ('Kythorn', 30, 7, 'month', true, new_calendar),
    ('Flamerule', 30, 8, 'month', true, new_calendar),
    ('Midsummer', 1, 9, 'extra', false, new_calendar),
    ('Shieldmeet', 0, 10, 'extra', false, new_calendar),
    ('Eleasis', 30, 11, 'month', true, new_calendar),
    ('Eleint', 30, 12, 'month', true, new_calendar),
    ('Highharvestide', 1, 13, 'extra', false, new_calendar),
    ('Marpenoth', 30, 14, 'month', true, new_calendar),
    ('Uktar', 30, 15, 'month', true, new_calendar),
    ('Feast of the Moon', 1, 16, 'extra', false, new_calendar),
    ('Nightal', 30, 17, 'month', true, new_calendar);

  insert into public.calendar_moons (name, cycle, shift, rounding, color, shadow_color, hidden, calendar_id) values
    ('Selûne', 30.44, 30, 'round', '#f1f5f9', '#1e293b', false, new_calendar);

  insert into public.calendar_event_categories (name, color, hidden, calendar_id) values
    ('Festivals', 'yellow', false, new_calendar),
    ('Sky', 'indigo', false, new_calendar),
    ('Elven holidays', 'emerald', false, new_calendar),
    ('GM notes', 'black', true, new_calendar);

  insert into public.calendar_events (title, description, location, start_date, end_date, repeat, hidden, category, calendar_id) values
    ('Midwinter', '<p>A holiday to make and renew alliances, as the long cold days begin.</p>', null, '{"day":1,"month":1,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Greengrass', '<p>The first day of spring in the calendar. The first flowers of the year come out.</p>', null, '{"day":1,"month":5,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Midsummer', '<p>A night of feasting, music and love, blessed by the gods.</p>', null, '{"day":1,"month":9,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Shieldmeet', '<p>A day of alliances and tournaments, held every four years on the day after Midsummer. It was taken from the elves'' Cinnaelos''Cor in 20 DR.</p>', null, '{"day":1,"month":10,"year":20}', null, '{"unit":"year","every":4}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Highharvestide', '<p>Autumn comes with the harvest in. It is a day of feasts, and of setting out on long journeys.</p>', null, '{"day":1,"month":13,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Feast of the Moon', '<p>Winter comes, and the dead are honoured with the tales of their deeds.</p>', null, '{"day":1,"month":16,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Festivals'), new_calendar),
    ('Spring Equinox', '<p>Day and night last as long as each other, and the days start winning.</p>', null, '{"day":19,"month":3,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Sky'), new_calendar),
    ('Summer Solstice', '<p>The longest day of the year.</p>', null, '{"day":20,"month":7,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Sky'), new_calendar),
    ('Autumn Equinox', '<p>Day and night last as long as each other, and the nights start winning.</p>', null, '{"day":21,"month":12,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Sky'), new_calendar),
    ('Winter Solstice', '<p>The longest night of the year.</p>', null, '{"day":20,"month":17,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Sky'), new_calendar),
    ('Memory of the Slaughter', '<p>The followers of Shevarash, the elven god of vengeance, mourn the elves the drow slew.</p>', null, '{"day":30,"month":0,"year":1}', '{"day":1,"month":2,"year":1}', '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Elven holidays'), new_calendar),
    ('Springrite', '<p>A week of elven festivities from the spring equinox, given over to romance.</p>', null, '{"day":19,"month":3,"year":1}', '{"day":26,"month":3,"year":1}', '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Elven holidays'), new_calendar),
    ('Agelong', '<p>The elves celebrate Corellon Larethian, their creator, on the summer solstice.</p>', null, '{"day":20,"month":7,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Elven holidays'), new_calendar),
    ('Session 1', '<p>The first session of your campaign. This event and its category are private. You can keep your notes here, and no one else sees them.</p>', null, '{"day":1,"month":0,"year":1492}', null, null, true, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'GM notes'), new_calendar);

  insert into public.calendars
    (name, color, state, list_on_explore, today, weekdays, week_start, leap_rules, seasons, eras, review_status, reviewed_at, world_id)
  values (
    'Galifar calendar', 'emerald', 'published', true,
    '{"day":1,"month":0,"year":998}',
    '["Sul","Mol","Zol","Wir","Zor","Far","Sar"]', 0,
    '[]',
    '[{"name":"Spring","month":2,"color":"green"},{"name":"Summer","month":5,"color":"yellow"},{"name":"Autumn","month":8,"color":"orange"},{"name":"Winter","month":11,"color":"sky"}]',
    '[{"name":"Years of the Kingdom","acronym":"YK","start":{"day":1,"month":0,"year":1},"resetYears":false,"endsYear":false}]',
    'approved', now(), new_world
  )
  returning id into new_calendar;

  insert into public.calendar_months (name, days, position, kind, in_week, calendar_id) values
    ('Zarantyr', 28, 0, 'month', true, new_calendar),
    ('Olarune', 28, 1, 'month', true, new_calendar),
    ('Therendor', 28, 2, 'month', true, new_calendar),
    ('Eyre', 28, 3, 'month', true, new_calendar),
    ('Dravago', 28, 4, 'month', true, new_calendar),
    ('Nymm', 28, 5, 'month', true, new_calendar),
    ('Lharvion', 28, 6, 'month', true, new_calendar),
    ('Barrakas', 28, 7, 'month', true, new_calendar),
    ('Rhaan', 28, 8, 'month', true, new_calendar),
    ('Sypheros', 28, 9, 'month', true, new_calendar),
    ('Aryth', 28, 10, 'month', true, new_calendar),
    ('Vult', 28, 11, 'month', true, new_calendar);

  insert into public.calendar_moons (name, cycle, shift, rounding, color, shadow_color, hidden, calendar_id) values
    ('Zarantyr', 28, 0, 'round', '#f8fafc', '#334155', false, new_calendar),
    ('Olarune', 35, 0, 'round', '#fed7aa', '#7c2d12', false, new_calendar),
    ('Therendor', 42, 0, 'round', '#d4d4d8', '#3f3f46', false, new_calendar),
    ('Eyre', 49, 0, 'round', '#cbd5e1', '#1e293b', false, new_calendar),
    ('Dravago', 56, 0, 'round', '#ddd6fe', '#3b2f7a', false, new_calendar),
    ('Nymm', 63, 0, 'round', '#fef08a', '#713f12', false, new_calendar),
    ('Lharvion', 70, 0, 'round', '#e7e5e4', '#0c0a09', false, new_calendar),
    ('Barrakas', 77, 0, 'round', '#e5e7eb', '#374151', false, new_calendar),
    ('Rhaan', 84, 0, 'round', '#bae6fd', '#0c4a6e', false, new_calendar),
    ('Sypheros', 91, 0, 'round', '#a1a1aa', '#27272a', false, new_calendar),
    ('Aryth', 98, 0, 'round', '#fb923c', '#7c2d12', false, new_calendar),
    ('Vult', 105, 0, 'round', '#9ca3af', '#1f2937', false, new_calendar);

  insert into public.calendar_event_categories (name, color, hidden, calendar_id) values
    ('Holidays', 'amber', false, new_calendar),
    ('Silver Flame', 'sky', false, new_calendar),
    ('History', 'red', false, new_calendar),
    ('GM notes', 'black', true, new_calendar);

  insert into public.calendar_events (title, description, location, start_date, end_date, repeat, hidden, category, calendar_id) values
    ('Sun''s Blessing', '<p>Dol Arrah''s festival of peace. Enemies set their quarrels aside for a day.</p>', null, '{"day":15,"month":2,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Aureon''s Crown', '<p>Aureon''s day of knowledge. Schools hold their graduations, and priests give sermons on lore.</p>', null, '{"day":26,"month":4,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Brightblade', '<p>Dol Dorn''s day, with contests of arms and of strength across Khorvaire.</p>', null, '{"day":12,"month":5,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('The Hunt', '<p>Balinor''s day. Hunters track down a dangerous beast, and share its meat in a feast.</p>', null, '{"day":4,"month":7,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Boldrei''s Feast', '<p>Boldrei''s day of hearth and community, with great feasts and many weddings.</p>', null, '{"day":9,"month":8,"year":1}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Wildnight', '<p>The Fury''s nights, when passions run wild. The streets fill with revellers.</p>', null, '{"day":18,"month":9,"year":1}', '{"day":19,"month":9,"year":1}', '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Long Shadows', '<p>The three darkest nights of the year, the Shadow''s own. Most people stay home, and dark magic grows stronger.</p>', null, '{"day":26,"month":11,"year":1}', '{"day":28,"month":11,"year":1}', '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Holidays'), new_calendar),
    ('Rebirth Eve', '<p>A night of vigil and of spiritual renewal for the faithful of the Silver Flame.</p>', null, '{"day":14,"month":0,"year":300}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Silver Flame'), new_calendar),
    ('The Ascension', '<p>The faithful remember Tira Miron, who gave her life to bind a demon lord and became the Voice of the Flame.</p>', null, '{"day":1,"month":9,"year":300}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Silver Flame'), new_calendar),
    ('Fathen''s Fall', '<p>The faithful honour Fathen, a hero of the Flame killed by wererats in the streets of Sharn.</p>', 'Sharn', '{"day":25,"month":7,"year":300}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'Silver Flame'), new_calendar),
    ('Founding of Galifar', '<p>Galifar ir''Wynarn I unites the Five Nations into one kingdom. Years are counted from its founding.</p>', null, '{"day":1,"month":0,"year":1}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('The Day of Mourning', '<p>Cyre is destroyed in a day, for reasons no one knows. A dead-grey mist covers what is now the Mournland.</p>', 'Cyre', '{"day":20,"month":1,"year":994}', null, null, false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Treaty of Thronehold', '<p>The treaty that ends the Last War is signed in 996 YK, and its anniversary kept since.</p>', 'Thronehold', '{"day":11,"month":10,"year":996}', null, '{"unit":"year","every":1}', false, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'History'), new_calendar),
    ('Session 1', '<p>The first session of your campaign. This event and its category are private. You can keep your notes here, and no one else sees them.</p>', null, '{"day":1,"month":0,"year":998}', null, null, true, (select id from public.calendar_event_categories where calendar_id = new_calendar and name = 'GM notes'), new_calendar);
end;
$seed$;
