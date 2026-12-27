import { z } from "zod"
import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"
import type { Character } from "@@/models/Characters"

const querySchema = z
  .object({
    id: z.coerce.number().positive().int().optional(),
    shortId: z.string().min(1).optional(),
    worldId: z.coerce.number().positive().int().optional(),
    latest: z.coerce.number().positive().int().optional(),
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
      .maybeSingle<Character>()
    if (error) throw unknownError()
    return { data }
  }

  const client = asVisitor ? visitorSupabaseClient(event) : await serverSupabaseClient(event)
  const isSignedIn = !asVisitor && Boolean(await serverSupabaseUser(event))
  const hiddenDates = isSignedIn ? `, ${HIDDEN_DATES_FIELDS}` : ""

  if (id) {
    const result = await client
      .from("characters")
      .select(CHARACTER_FIELDS + hiddenDates)
      .order("position", { referencedTable: "sections" })
      .order("id", { referencedTable: "sections" })
      .eq("id", id)
      .limit(1)
      .single<StoredCharacter>()
    return { ...result, data: result.data && withHiddenDates(result.data) }
  }

  const characters = await allRows<StoredCharacterCard>((from, to) =>
    client
      .from("characters")
      .select(`${CHARACTER_CARD_FIELDS}, ${SECTION_EDITS_FIELDS}${hiddenDates}`, { count: "exact" })
      .eq("world_id", worldId!)
      .order("id")
      .range(from, to)
      .overrideTypes<StoredCharacterCard[], { merge: false }>()
  )
  const cards = characters.map(toCharacterCard)
  if (!latest) return { data: cards }

  const lastEdited = cards.toSorted((a, b) => b.updatedAt!.localeCompare(a.updatedAt!))
  return { data: lastEdited.slice(0, latest), count: cards.length }
})
