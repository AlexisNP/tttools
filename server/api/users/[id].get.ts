import { z } from "zod"
import type { ProfileWorld, PublicProfile } from "@@/models/Profile"

const paramsSchema = z.object({ id: z.uuid() })

export default defineEventHandler(async (event): Promise<PublicProfile> => {
  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du profil est manquant ou mal renseigné."
    )
  }

  const client = visitorSupabaseClient(event)
  const [profile, worlds] = await Promise.all([
    client
      .from("profiles")
      .select("name")
      .eq("user_id", params.id)
      .maybeSingle<{ name: string | null }>(),
    client
      .from("worlds")
      .select(
        `id, name, description,
        calendars!inner (
          id, shortId:short_id, name, color, isMain:is_main, createdAt:created_at,
          eventNb:calendar_events (count)
        )`
      )
      .eq("gm_id", params.id)
      .order("id")
      .order("id", { referencedTable: "calendars" })
      .overrideTypes<ProfileWorld[], { merge: false }>()
  ])

  if (profile.error || worlds.error) throw unknownError()
  if (!profile.data) {
    throw validationError(
      [
        {
          path: ["id"],
          code: "profile_not_found",
          message: "Ce profil n'existe pas ou n'est pas public."
        }
      ],
      "Le profil demandé est introuvable."
    )
  }
  return { id: params.id, name: profile.data.name, worlds: worlds.data }
})
