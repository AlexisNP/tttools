import { serverSupabaseClient } from "#supabase/server"
import type { Moderation, ContentTarget } from "@@/models/Moderation"

interface Context {
  id: number
  name: string
}

interface HiddenRow {
  id: number
  name?: string
  title?: string
  shortId?: string
  moderation: Moderation
  owner?: { username: string } | null
  calendarNb?: { count: number }[]
  world?: (Context & { owner?: { username: string } | null }) | null
  calendar?: (Context & { shortId: string; world: Context | null }) | null
}

const HIDDEN_QUERIES = {
  world: {
    table: "worlds",
    fields:
      "id, name, moderation, owner:users!worlds_gm_id_fkey (username), calendarNb:calendars (count)"
  },
  calendar: {
    table: "calendars",
    fields:
      "id, shortId:short_id, name, moderation, world:worlds (id, name, owner:users!worlds_gm_id_fkey (username))"
  },
  event: {
    table: "calendar_events",
    fields: `id, title, moderation,
      calendar:calendars (id, shortId:short_id, name, world:worlds (id, name))`
  },
  character: {
    table: "characters",
    fields:
      "id, shortId:short_id, name, moderation, world:worlds (id, name, owner:users!worlds_gm_id_fkey (username))"
  }
} as const

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: query, error: queryError } = await getValidatedQuery(
    event,
    pageQuerySchema.safeParse
  )
  if (queryError) throw validationError(schemaIssues(queryError), "La page est mal renseignée.")

  const client = await serverSupabaseClient(event)
  const rows = (
    await Promise.all(
      (Object.keys(HIDDEN_QUERIES) as ContentTarget[]).map(async (target) => {
        const { table, fields } = HIDDEN_QUERIES[target]
        const found = await fetchAll<HiddenRow>((from, to) =>
          client
            .from(table)
            .select(fields)
            .not("moderation_hidden_at", "is", null)
            .order("id")
            .range(from, to)
            .overrideTypes<HiddenRow[], { merge: false }>()
        )
        return found.map((row) => ({ target, row }))
      })
    )
  )
    .flat()
    .sort((a, b) =>
      (b.row.moderation.hiddenAt ?? "").localeCompare(a.row.moderation.hiddenAt ?? "")
    )

  const page = paginate(rows, query.page)
  const ids = page.items.map(({ row }) => row.id)
  const hides = ids.length
    ? await client
        .from("moderation_actions")
        .select(
          "target, targetId:target_id, actor:users!moderation_actions_actor_id_fkey (username)"
        )
        .eq("action", "hide")
        .in("target_id", ids)
        .order("created_at", { ascending: false })
        .overrideTypes<
          { target: ContentTarget; targetId: number; actor: { username: string } | null }[],
          { merge: false }
        >()
    : { data: [], error: null }
  if (hides.error) throw unknownError()

  return {
    ...page,
    items: page.items.map(({ target, row }) => ({
      target,
      targetId: row.id,
      title: row.name ?? row.title ?? "",
      shortId: row.shortId ?? null,
      owner: row.owner?.username ?? row.world?.owner?.username ?? null,
      calendarNb: row.calendarNb?.[0]?.count ?? null,
      calendar: row.calendar ?? null,
      world: row.world ? { id: row.world.id, name: row.world.name } : (row.calendar?.world ?? null),
      moderation: row.moderation,
      hiddenBy:
        hides.data.find((h) => h.target === target && h.targetId === row.id)?.actor?.username ??
        null
    }))
  }
})
