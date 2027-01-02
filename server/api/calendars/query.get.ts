import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import type { Calendar } from "@@/models/CalendarConfig"

const querySchema = z.object({
  id: z.coerce.number().positive().int().optional(),
  shortId: z.string().optional(),
  worldId: z.coerce.number().positive().int().optional(),
  full: z.coerce.boolean().optional(),
  listed: z.coerce.boolean().optional()
})

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const query = await getValidatedQuery(event, querySchema.parse)
  const isFull = query.full && (query.id || query.shortId)

  const partialFields = `
    id,
    shortId:short_id,
    name,
    today,
    months:calendar_months (${MONTH_FIELDS}),
    weekdays,
    weekStart:week_start,
    leapRules:leap_rules,
    seasons,
    eras,
    state,
    listOnExplore:list_on_explore,
    ${query.worldId ? "isMain:is_main," : ""}
    color,
    moderation,
    createdAt:created_at,
    updatedAt:updated_at,
    eventNb:calendar_events(count),
    world:worlds (
      id,
      name,
      gmId:gm_id,
      authorName:author_name,
      scene,
      state,
      moderation
    )
  `

  const fullFields = `
    id,
    shortId:short_id,
    name,
    today,
    months:calendar_months (${MONTH_FIELDS}),
    weekdays,
    weekStart:week_start,
    leapRules:leap_rules,
    seasons,
    eras,
    state,
    listOnExplore:list_on_explore,
    color,
    moderation,
    createdAt:created_at,
    updatedAt:updated_at,
    events:calendar_events (${EVENT_FIELDS}),
    categories:calendar_event_categories (${CATEGORY_FIELDS}),
    moons:calendar_moons (${MOON_FIELDS}),
    eventNb:calendar_events(count),
    world:worlds (
      id,
      name,
      gmId:gm_id,
      authorName:author_name,
      bannerPath:banner_path,
      scene,
      state,
      moderation,
      characterNb:characters(count)
    )
  `

  let output

  if (isFull) {
    // Moons in the order they were sent (see MOON_FIELDS), events in the order they were created
    // (as `withAllEvents` pages them): the database keeps no order, an updated row moves to the
    // end, and a file saved twice from an unchanged calendar would differ
    output = client
      .from("calendars")
      .select(fullFields)
      .order("id", { referencedTable: "moons" })
      .order("id", { referencedTable: "events" })
  } else {
    output = client.from("calendars").select(partialFields)
  }

  // Read in full, a calendar comes with all its events, even past PostgREST's row limit
  if (query.shortId || query.id) {
    const [{ data: calendar, error }, approved] = await Promise.all([
      (query.shortId
        ? output.eq("short_id", query.shortId)
        : output.eq("id", query.id!)
      ).maybeSingle<StoredFullCalendar>(),
      query.shortId
        ? client
            .from("calendars")
            .select("id", { count: "exact", head: true })
            .eq("short_id", query.shortId)
            .eq("state", "published")
            .eq("list_on_explore", true)
            .eq("review_status", "approved")
        : undefined
    ])
    if (error || approved?.error) throw unknownError()
    if (!calendar) return { data: null }

    const listed = approved && { listed: approved.count === 1 }
    if (!isFull) return { data: { ...calendar, ...listed } }

    const [complete, characters] = await Promise.all([
      withAllEvents(client, calendar),
      calendarCharacters(event, client, calendar)
    ])
    const read = await withMentionedCharacters(event, client, { ...complete, characters })
    return { data: { ...read, ...listed } }
  }

  if (query.worldId) {
    output = output.eq("world_id", query.worldId)
  }

  if (query.listed) {
    output = output
      .eq("state", "published")
      .eq("list_on_explore", true)
      .eq("review_status", "approved")
      .not("owner_banned", "is", true)
  }

  const { data, error } = await output.overrideTypes<Calendar[], { merge: false }>()
  if (error) throw unknownError()
  return { data }
})
