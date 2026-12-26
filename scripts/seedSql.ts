import {
  calendarTemplates,
  type CalendarTemplate,
  type TemplateCalendar
} from "../shared/utils/calendar/templates"

const SEEDED_TEMPLATES = ["gregorian", "republican", "exandria", "harptos", "galifar"]

const text = (value: string | null | undefined) =>
  value == null ? "null" : `'${value.replaceAll("'", "''")}'`
const json = (value: unknown) => (value == null ? "null" : text(JSON.stringify(value)))

function insertAll(table: string, columns: string[], rows: (string | number | boolean)[][]) {
  if (!rows.length) return ""
  const values = rows.map((row) => `    (${row.join(", ")})`).join(",\n")
  return `
  insert into public.${table} (${columns.join(", ")}) values
${values};
`
}

function calendarSql(calendar: TemplateCalendar) {
  const categoryId = (index: number | null | undefined) =>
    index == null
      ? "null"
      : `(select id from public.calendar_event_categories where calendar_id = new_calendar and name = ${text(calendar.categories[index]!.name)})`

  return [
    `
  insert into public.calendars
    (name, color, state, list_on_explore, today, weekdays, week_start, leap_rules, seasons, eras, review_status, reviewed_at, world_id)
  values (
    ${text(calendar.name)}, ${text(calendar.color)}, 'published', true,
    ${json(calendar.today)},
    ${json(calendar.weekdays)}, ${calendar.weekStart},
    ${json(calendar.leapRules)},
    ${json(calendar.seasons)},
    ${json(calendar.eras)},
    'approved', now(), new_world
  )
  returning id into new_calendar;
`,
    insertAll(
      "calendar_months",
      ["name", "days", "position", "kind", "in_week", "calendar_id"],
      calendar.months.map((month) => [
        text(month.name),
        month.days,
        month.position,
        text(month.kind ?? "month"),
        month.inWeek ?? true,
        "new_calendar"
      ])
    ),
    insertAll(
      "calendar_moons",
      ["name", "cycle", "shift", "rounding", "color", "shadow_color", "hidden", "calendar_id"],
      calendar.moons.map((moon) => [
        text(moon.name),
        moon.cycle,
        moon.shift,
        text(moon.rounding),
        text(moon.color),
        text(moon.shadowColor),
        moon.hidden,
        "new_calendar"
      ])
    ),
    insertAll(
      "calendar_event_categories",
      ["name", "color", "hidden", "calendar_id"],
      calendar.categories.map((category) => [
        text(category.name),
        text(category.color),
        category.hidden,
        "new_calendar"
      ])
    ),
    insertAll(
      "calendar_events",
      [
        "title",
        "description",
        "location",
        "start_date",
        "end_date",
        "repeat",
        "hidden",
        "category",
        "calendar_id"
      ],
      calendar.events.map((event) => [
        text(event.title),
        text(event.description),
        text(event.location),
        json(event.startDate),
        json(event.endDate),
        json(event.repeat),
        event.hidden ?? false,
        categoryId(event.category),
        "new_calendar"
      ])
    )
  ].join("")
}

export function seedSql() {
  const calendars = SEEDED_TEMPLATES.map((id) => {
    const template: CalendarTemplate = calendarTemplates.find((template) => template.id === id)!
    return template.build({
      locale: "en",
      now: new Date(2026, 11, 23, 12),
      random: () => 0
    })
  })

  return `do $seed$
declare
  new_world bigint;
  new_calendar bigint;
begin
  insert into public.worlds (name, description, color, state)
  values ('Demo world', 'Ready-made calendars, to try the app with.', 'emerald', 'published')
  returning id into new_world;
${calendars.map(calendarSql).join("")}end;
$seed$;
`
}
