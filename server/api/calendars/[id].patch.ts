import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import type { Calendar } from "@@/models/CalendarConfig"
import { postCalendarSchema } from "@@/models/CalendarConfig"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    postCalendarSchema.safeParse(body)
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du calendrier est manquant ou mal renseigné."
    )
  }

  if (bodyError) throw invalidBodyError(bodyError)

  await saveCalendar(client, params.id, bodyData.months, {
    leapRules: bodyData.leapRules,
    seasons: bodyData.seasons,
    eras: bodyData.eras,
    today: bodyData.today,
    categories: bodyData.categories,
    moons: bodyData.moons,
    details: {
      name: bodyData.name,
      world_id: bodyData.worldId,
      state: bodyData.state,
      list_on_explore: bodyData.listOnExplore,
      color: bodyData.color,
      weekdays: bodyData.weekdays,
      week_start: bodyData.weekStart
    }
  })

  try {
    const { data, error } = await client
      .from("calendars")
      .select(
        `
        id,
        name,
        color,
        state,
        listOnExplore:list_on_explore,
        weekdays,
        weekStart:week_start,
        leapRules:leap_rules,
        seasons,
        eras,
        months:calendar_months (${MONTH_FIELDS}),
        categories:calendar_event_categories (${CATEGORY_FIELDS}),
        moons:calendar_moons (${MOON_FIELDS}),
        createdAt:created_at,
        updatedAt:updated_at
      `
      )
      .eq("id", params.id)
      // In the order they were sent (see MOON_FIELDS)
      .order("id", { referencedTable: "moons" })
      .single<Calendar>()

    if (error) throw error

    return data
  } catch (err) {
    console.log(err)
    throw unknownError()
  }
})
