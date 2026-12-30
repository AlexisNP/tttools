import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import {
  ACCOUNT_CHARACTERS,
  type AccountDetail,
  type AccountWorld,
  type ModerationHistoryEntry,
  type ReportOnItem
} from "@@/models/Moderation"

const paramsSchema = z.object({ id: z.uuid() })

const LATEST_REPORTS = 200
const LATEST_ACTIONS = 50

type AccountCharacter = AccountWorld["characters"][number]
type StoredCharacter = AccountCharacter & {
  categoryId: number | null
  category: { hidden: boolean } | null
}
type StoredWorld = Omit<AccountWorld, "characters" | "characterNb"> & {
  characters: StoredCharacter[]
  characterNb: { count: number }[]
}

function toAccountCharacter({
  categoryId,
  category,
  ...character
}: StoredCharacter): AccountCharacter {
  const isCategoryPrivate = categoryId !== null && (category?.hidden ?? true)
  return { ...character, hidden: character.hidden || isCategoryPrivate }
}

export default defineEventHandler(async (event): Promise<AccountDetail> => {
  await requireModerator(event)
  const params = validParams(
    event,
    paramsSchema,
    "L'identifiant du compte est manquant ou mal renseigné."
  )

  const client = await serverSupabaseClient(event)
  const [account, worlds, reports, contentReports, history] = await Promise.all([
    client
      .from("users")
      .select(
        `${PERSON_FIELDS}, isStaff:is_staff, hasProfile:has_public_profile,
        ban:account_bans (${BAN_FIELDS})`
      )
      .eq("id", params.id)
      .is("ban.is_active", true)
      .maybeSingle<AccountDetail["account"]>(),
    client
      .from("worlds")
      .select(
        `id, name, state, moderation,
        calendars (id, shortId:short_id, name, state, moderation),
        characters (id, shortId:short_id, name, hidden, moderation, categoryId:category,
          category:character_categories!characters_category_fkey (hidden)),
        characterNb:characters (count)`
      )
      .eq("gm_id", params.id)
      .order("id")
      .order("id", { referencedTable: "calendars" })
      .order("moderation_hidden_at", {
        referencedTable: "characters",
        ascending: false,
        nullsFirst: false
      })
      .order("id", { referencedTable: "characters", ascending: false })
      .limit(ACCOUNT_CHARACTERS, { referencedTable: "characters" })
      .overrideTypes<StoredWorld[], { merge: false }>(),
    client
      .from("content_reports")
      .select(ITEM_REPORT_FIELDS)
      .eq("target", "account")
      .eq("owner_id", params.id)
      .order("created_at", { ascending: false })
      .overrideTypes<ReportOnItem[], { merge: false }>(),
    client
      .from("content_reports")
      .select(REPORT_ROW_FIELDS)
      .neq("target", "account")
      .eq("owner_id", params.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(LATEST_REPORTS)
      .overrideTypes<ReportRow[], { merge: false }>(),
    client
      .from("moderation_actions")
      .select(HISTORY_FIELDS)
      .eq("owner_id", params.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(LATEST_ACTIONS)
      .overrideTypes<ModerationHistoryEntry[], { merge: false }>()
  ])

  if (account.error || worlds.error || reports.error || contentReports.error || history.error) {
    throw unknownError()
  }
  if (!account.data) {
    throw validationError(
      [{ path: ["id"], code: "account_not_found", message: "Ce compte n'existe pas." }],
      "Le compte demandé est introuvable."
    )
  }

  return {
    account: account.data,
    worlds: worlds.data.map(({ characters, characterNb, ...world }) => ({
      ...world,
      characters: characters.map(toAccountCharacter),
      characterNb: characterNb[0]?.count ?? 0
    })),
    reports: reports.data,
    reportedItems: groupReports(contentReports.data.reverse()),
    history: history.data
  }
})
