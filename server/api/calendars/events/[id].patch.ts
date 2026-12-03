import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import { postEventBodySchema, type CalendarEvent, type EventRepeat } from "@@/models/CalendarEvent"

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
    postEventBodySchema.safeParse(body)
  )

  if (paramsError) {
    throw createError({
      cause: "Utilisateur",
      fatal: false,
      message: "L'identifiant de l'évènement est manquant ou mal renseigné.",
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

  // No `repeat` in the body keeps the event's rule (null removes it): check the dates against it
  let repeat = bodyData.event.repeat
  if (repeat === undefined) {
    const { data: current } = await client
      .from("calendar_events")
      .select("repeat")
      .eq("id", params.id)
      .maybeSingle<{ repeat: EventRepeat | null }>()
    repeat = current?.repeat
  }

  await assertValidEventDates(client, bodyData.calendarId, { ...bodyData.event, repeat })

  try {
    const { data, error } = await client
      .from("calendar_events")
      .update({
        start_date: bodyData?.event.startDate,
        end_date: bodyData.event.endDate,
        title: bodyData?.event.title,
        description: bodyData.event.description,
        location: bodyData.event.location,
        hidden: bodyData.event.hidden,
        category: bodyData.event.category?.id,
        ...(bodyData.event.repeat !== undefined && { repeat: bodyData.event.repeat }),
        // Its dates were just checked against the calendar: they exist
        orphaned: false,
        calendar_id: bodyData?.calendarId
      } as never)
      .eq("id", params.id)
      .select(EVENT_FIELDS)
      .single<CalendarEvent>()

    if (error) throw error

    return data
  } catch (err) {
    throw createError({
      cause: "Serveur",
      status: 500,
      fatal: false,
      message: "Une erreur inconnue est survenue."
    })
  }
})
