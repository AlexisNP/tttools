import { z } from "zod"
import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"

const LATEST_MAX = 100

const querySchema = z
  .object({
    id: z.coerce.number().positive().int().optional(),
    shortId: z.string().min(1).optional(),
    worldId: z.coerce.number().positive().int().optional(),
    latest: z.coerce.number().positive().int().max(LATEST_MAX).optional(),
    asVisitor: z.coerce.boolean().optional()
  })
  .refine(({ id, shortId, worldId }) => id || shortId || worldId)

export default defineEventHandler(async (event) => {
  const { id, shortId, worldId, latest, asVisitor } = await getValidatedQuery(
    event,
    querySchema.parse
  )

  if (shortId) {
    const { data, error } = await visitorSupabaseClient(event)
      .from("characters")
      .select(PUBLIC_CHARACTER_FIELDS)
      .eq("short_id", shortId)
      .order("position", { referencedTable: "sections" })
      .order("id", { referencedTable: "sections" })
      .order("id", { referencedTable: "relationships" })
      .maybeSingle<StoredCharacterPage>()
    if (error) throw unknownError()
    return { data: data && toCharacterPage(data) }
  }

  const client = asVisitor ? visitorSupabaseClient(event) : await serverSupabaseClient(event)
  const isSignedIn = !asVisitor && Boolean(await serverSupabaseUser(event))
  const hiddenDates = isSignedIn ? `, ${HIDDEN_DATES_FIELDS}` : ""
  const cardFields = `${CHARACTER_CARD_FIELDS}${isSignedIn ? ", moderation" : ""}${hiddenDates}`

  if (id) {
    const { data, error } = await client
      .from("characters")
      .select(CHARACTER_FIELDS + hiddenDates)
      .order("position", { referencedTable: "sections" })
      .order("id", { referencedTable: "sections" })
      .order("id", { referencedTable: "relationships" })
      .eq("id", id)
      .maybeSingle<StoredCharacterPage>()
    if (error) throw unknownError()
    return { data: data && toCharacterPage(data) }
  }

  if (latest) {
    const readLatest = () =>
      client
        .from("characters")
        .select(cardFields, { count: "exact" })
        .eq("world_id", worldId!)
        .limit(latest)
    const results = await Promise.all([
      readLatest()
        .not("updated_at", "is", null)
        .order("updated_at", { ascending: false })
        .overrideTypes<StoredCharacter[], { merge: false }>(),
      readLatest()
        .is("updated_at", null)
        .order("created_at", { ascending: false })
        .overrideTypes<StoredCharacter[], { merge: false }>()
    ])
    if (results.some(({ error }) => error)) throw unknownError()

    return {
      data: results
        .flatMap(({ data }) => data ?? [])
        .map(toCharacterCard)
        .toSorted((a, b) => b.updatedAt!.localeCompare(a.updatedAt!))
        .slice(0, latest),
      count: results.reduce((sum, { count }) => sum + (count ?? 0), 0)
    }
  }

  const characters = await allRows<StoredCharacter>((from, to) =>
    client
      .from("characters")
      .select(cardFields, { count: "exact" })
      .eq("world_id", worldId!)
      .order("id")
      .range(from, to)
      .overrideTypes<StoredCharacter[], { merge: false }>()
  )
  return { data: characters.map(toCharacterCard) }
})
