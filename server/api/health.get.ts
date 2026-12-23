export default defineEventHandler(async (event) => {
  const { error } = await visitorSupabaseClient(event)
    .from("worlds")
    .select("id")
    .limit(1)
    .abortSignal(AbortSignal.timeout(5000))
  if (error) throw unknownError()

  return { ok: true, release: useRuntimeConfig(event).release || null }
})
