import { serverSupabaseClient } from "#supabase/server"
import { mainCalendarSchema, type World } from "@@/models/World"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    mainCalendarSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

  const { data: calendar, error: calendarError } = await client
    .from("calendars")
    .select("id")
    .eq("id", bodyData.calendarId)
    .eq("world_id", params.id)
    .maybeSingle<{ id: number }>()

  if (calendarError) throw unknownError()
  if (!calendar) {
    throw validationError(
      [
        {
          path: ["calendarId"],
          code: "not_in_world",
          message: "Ce calendrier n'est pas dans ce monde."
        }
      ],
      "Le calendrier principal n'est pas valide."
    )
  }

  try {
    const { data, error } = await client
      .from("worlds")
      .update({ main_calendar_id: calendar.id } as never)
      .eq("id", params.id)
      .select(WORLD_FIELDS)
      .single<World>()

    if (error) throw error

    return data
  } catch {
    throw unknownError()
  }
})
