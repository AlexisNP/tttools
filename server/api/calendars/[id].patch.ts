import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import type { Calendar } from "@@/models/CalendarConfig"
import { postCalendarSchema } from "@@/models/CalendarConfig"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    postCalendarSchema.safeParse(body)
  )

  if (paramsError) {
    throw createError({
      cause: "Utilisateur",
      fatal: false,
      message: "L'identifiant du calendrier est manquant ou mal renseigné.",
      status: 401
    })
  }

  if (bodyError) {
    const error = createError({
      cause: "Utilisateur",
      fatal: false,
      statusCode: 401,
      statusMessage: "Validation Error",
      message: "Erreur de validation du schéma, probablement dûe à une erreur utilisateur.",
      data: {
        errors: bodyError.issues.map((issue) => ({
          path: issue.path,
          message: issue.message,
          code: issue.code
        }))
      }
    })

    throw error
  }

  // Months (and leap rules, seasons, eras and today) first, then categories and moons: a refused
  // change leaves the rest of the calendar as it was. Today, like the leap rules, seasons and eras,
  // uses the new month order. Events whose dates are gone (or back) are marked orphaned (or no
  // longer)
  await saveCalendarMonths(client, params.id, bodyData.months, {
    leapRules: bodyData.leapRules,
    seasons: bodyData.seasons,
    eras: bodyData.eras,
    today: bodyData.today
  })

  // No categories in the body keeps the calendar's ([] deletes them)
  if (bodyData.categories) await saveCalendarCategories(client, params.id, bodyData.categories)
  // Same for moons
  if (bodyData.moons) await saveCalendarMoons(client, params.id, bodyData.moons)

  try {
    const { data, error } = await client
      .from("calendars")
      .update({
        name: bodyData.name,
        world_id: bodyData.worldId,
        today: bodyData.today,
        state: bodyData.state,
        color: bodyData.color,
        // No weeks in the body keeps the calendar's weeks ([] and 0 remove them)
        ...(bodyData.weekdays !== undefined && {
          weekdays: bodyData.weekdays,
          week_start: bodyData.weekStart
        })
      } as never)
      .eq("id", params.id)
      .select(
        `
        id,
        name,
        color,
        state,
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
      // In the order they were sent (see MOON_FIELDS)
      .order("id", { referencedTable: "moons" })
      .single<Calendar>()

    if (error) throw error

    return data
  } catch (err) {
    console.log(err)
    throw createError({
      cause: "Serveur",
      status: 500,
      fatal: false,
      message: "Une erreur inconnue est survenue."
    })
  }
})
