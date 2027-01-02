import { admin } from "../e2e/helpers/supabase"

export interface PerfCalendar {
  id: number
  shortId: string
}

const MONTHS = 12
const DAYS = 30
const COLORS = ["red", "lime", "sky", "amber"]

export async function createPerfCalendar(
  worldId: number,
  size: { events: number; repeated: number; moons: number; years: number }
): Promise<PerfCalendar> {
  const { data: calendar } = await admin
    .from("calendars")
    .insert({
      name: `Perf ${size.events}`,
      world_id: worldId,
      state: "published",
      today: { day: 10, month: 5, year: 1200 },
      weekdays: ["Ambra", "Boreal", "Cindra", "Dorna", "Embra", "Frosta", "Glima"],
      week_start: 0,
      leap_rules: [{ month: 1, days: 1, every: 4, offset: 0 }]
    })
    .select("id, short_id")
    .single()
    .throwOnError()

  const calendar_id = calendar.id
  await admin
    .from("calendar_months")
    .insert(
      Array.from({ length: MONTHS }, (_, position) => ({
        name: `Month ${position + 1}`,
        days: DAYS,
        position,
        kind: "month",
        in_week: true,
        calendar_id
      }))
    )
    .throwOnError()
  await admin
    .from("calendar_moons")
    .insert(
      Array.from({ length: size.moons }, (_, index) => ({
        name: `Moon ${index + 1}`,
        cycle: 10 + index * 7.3,
        shift: index,
        rounding: "floor",
        color: "#fefce8",
        shadow_color: "#334155",
        hidden: false,
        calendar_id
      }))
    )
    .throwOnError()
  const { data: categories } = await admin
    .from("calendar_event_categories")
    .insert(COLORS.map((color) => ({ name: color, color, calendar_id })))
    .select("id")
    .throwOnError()

  const events = Array.from({ length: size.events }, (_, index) => {
    const start = {
      day: 1 + ((index * 7) % (DAYS - 4)),
      month: (index * 5) % MONTHS,
      year: 1200 - size.years + (index % (2 * size.years + 1))
    }
    const unit = ["month", "year", "day"][index % 3]
    return {
      title: `Event number ${index} of the realm`,
      description: "<p>Lorem ipsum dolor sit amet, <strong>consectetur</strong> elit.</p>".repeat(
        1 + (index % 4)
      ),
      start_date: start,
      end_date: index % 5 ? null : { ...start, day: start.day + 1 + (index % 3) },
      repeat: index < size.repeated ? { unit, every: unit === "day" ? 15 : 1 } : null,
      category: categories[index % categories.length]!.id,
      hidden: false,
      calendar_id
    }
  })
  for (let from = 0; from < events.length; from += 250) {
    const { data: added } = await admin
      .from("calendar_events")
      .insert(events.slice(from, from + 250))
      .select("id, category")
      .throwOnError()
    await admin
      .from("calendar_event_categories_links")
      .insert(
        added.flatMap(({ id, category }) => {
          const others = categories.filter((other) => other.id !== category)
          return [others[0]!, others[1]!].map((other, index) => ({
            calendar_event_id: id,
            calendar_event_category_id: other.id,
            secret: index === 1
          }))
        })
      )
      .throwOnError()
  }

  return { id: calendar.id, shortId: calendar.short_id }
}
