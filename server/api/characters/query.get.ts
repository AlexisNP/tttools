import { z } from "zod"
import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"

const querySchema = z
  .object({
    id: z.coerce.number().positive().int().optional(),
    shortId: z.string().min(1).optional(),
    worldId: z.coerce.number().positive().int().optional(),
    latest: z.coerce.number().positive().int().optional()
  })
  .refine(({ id, shortId, worldId }) => id || shortId || worldId)

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { id, shortId, worldId, latest } = await getValidatedQuery(event, querySchema.parse)
  const hiddenDates = (await serverSupabaseUser(event)) ? `, ${HIDDEN_DATES_FIELDS}` : ""

  if (id || shortId) {
    const character = client
      .from("characters")
      .select(CHARACTER_FIELDS + hiddenDates)
      .order("position", { referencedTable: "sections" })
      .order("id", { referencedTable: "sections" })
    const result = await (shortId ? character.eq("short_id", shortId) : character.eq("id", id!))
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
