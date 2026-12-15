import { serverSupabaseClient } from "#supabase/server"
import type { Calendar } from "@@/models/CalendarConfig"
import { postCalendarSchema } from "@@/models/CalendarConfig"
import { inCalendarOrder } from "@@/models/CalendarMonth"
import { sortSeasons } from "@@/models/Season"
import { sortEras } from "@@/models/Era"
import { calendarFrame } from "#shared/utils/calendar"

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: bodyData, error: schemaError } = await readValidatedBody(event, (body) =>
    postCalendarSchema.safeParse(body)
  )

  // Each schema issue, as the update route lists them, so the form can say what is wrong
  if (schemaError) {
    throw validationError(
      schemaError.issues.map(({ path, code, message }) => ({ path, code, message })),
      "Le schéma de la requête n'est pas complet ou mal renseigné."
    )
  }

  // Season start days and era dates against the months' lengths: the schema only knows them when
  // leap rules are sent, and a calendar created without any has none
  const issues = calendarMonthsIssues(
    inCalendarOrder(bodyData.months),
    bodyData.leapRules ?? [],
    bodyData.seasons ?? [],
    bodyData.eras ?? [],
    bodyData.today
  )
  if (issues.length) throw validationError(issues, CALENDAR_MONTHS_INVALID)

  // The events' dates against the months, leap rules and eras sent, before storing anything. An
  // imported calendar's orphaned events stay orphaned while their dates are still missing.
  let events: typeof bodyData.events = []
  if (bodyData.events?.length) {
    const frame = calendarFrame(
      // Numbered as they are stored below: the frame sorts months by position
      inCalendarOrder(bodyData.months).map(({ name, days, kind, inWeek }, position) => ({
        name,
        days,
        kind,
        inWeek,
        position
      })),
      bodyData.leapRules ?? [],
      bodyData.eras ?? []
    )
    events = withOrphans(frame, bodyData.events)
    assertValidCalendarEventDates(frame, events)
  }

  // Store calendarId for rollback / links
  let calendarId: number | null = null

  // First insert the calendar
  try {
    const { data, error } = await client
      .from("calendars")
      .insert({
        name: bodyData.name,
        today: bodyData.today,
        color: bodyData.color,
        state: bodyData.state,
        world_id: bodyData.worldId,
        // Left out: the calendar has no weeks (column defaults)
        ...(bodyData.weekdays !== undefined && {
          weekdays: bodyData.weekdays,
          week_start: bodyData.weekStart
        }),
        // Rules point to months by index: the months below are inserted in that order
        leap_rules: bodyData.leapRules ?? [],
        // Seasons too, stored in the order they start
        seasons: sortSeasons(bodyData.seasons ?? []),
        // Eras too, stored in the order they start
        eras: sortEras(bodyData.eras ?? [])
      } as never)
      .select("id")
      .single()

    if (data?.id) {
      calendarId = data.id
    }

    if (error) throw error
  } catch (err) {
    console.log(err)
    throw createError({
      cause: "Serveur",
      fatal: false,
      message: "Une erreur inconnue s'est produite pendant la création du calendrier.",
      status: 500
    })
  }

  // Months in calendar order (as the leap rules, seasons and eras count them), numbered from 0
  const months = inCalendarOrder(bodyData.months).map((month, position) => ({
    ...toMonthRow(month),
    position,
    calendar_id: calendarId
  }))

  // Bulk insert the months
  try {
    const { error } = await client.from("calendar_months").insert(months as never)

    if (error) throw error
  } catch {
    // If we found an error, rollback the calendar
    if (calendarId) {
      await client.from("calendars").delete().eq("id", calendarId).single()
    }

    throw createError({
      cause: "Serveur",
      fatal: false,
      message: "Une erreur inconnue s'est produite pendant la création des mois du calendrier.",
      status: 500
    })
  }

  // Then the categories, if any
  if (calendarId && bodyData.categories?.length) {
    try {
      await saveCalendarCategories(client, calendarId, bodyData.categories)
    } catch (error) {
      await client.from("calendars").delete().eq("id", calendarId).single()
      throw error
    }
  }

  // Then the moons, if any
  if (calendarId && bodyData.moons?.length) {
    try {
      await saveCalendarMoons(client, calendarId, bodyData.moons)
    } catch (error) {
      await client.from("calendars").delete().eq("id", calendarId).single()
      throw error
    }
  }

  // Then the events, last: they point to the categories
  if (calendarId && events.length) {
    try {
      await saveCalendarEvents(client, calendarId, events, bodyData.categories ?? [])
    } catch (error) {
      await client.from("calendars").delete().eq("id", calendarId).single()
      throw error
    }
  }

  if (calendarId) {
    try {
      return client.from("calendars").select("*").eq("id", calendarId).limit(1).single<Calendar>()
    } catch {
      throw createError({
        cause: "Serveur",
        fatal: false,
        message: "Impossible de récupérer les données du calendrier créé.",
        status: 500
      })
    }
  }
})
