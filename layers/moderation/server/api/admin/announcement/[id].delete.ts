import { serverSupabaseClient } from "#supabase/server"

export default defineEventHandler(async (event) => {
  await requireAnnouncer(event)
  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de l'annonce est manquant ou mal renseigné."
  )

  const client = await serverSupabaseClient(event)
  const { error } = await client.from("announcements").delete().eq("id", params.id)

  if (error) throw unknownError()
  return { ok: true }
})
