import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import type {
  AccountDetail,
  AccountWorld,
  ModerationHistoryEntry,
  ReportOnItem
} from "@@/models/Moderation"

const paramsSchema = z.object({ id: z.uuid() })

const LATEST_REPORTS = 200
const LATEST_ACTIONS = 50

export default defineEventHandler(async (event): Promise<AccountDetail> => {
  await requireModerator(event)
  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du compte est manquant ou mal renseigné."
    )
  }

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
      .maybeSingle<AccountRow & { isStaff: boolean; hasProfile: boolean }>(),
    client
      .from("worlds")
      .select(
        `id, name, state, moderation,
        calendars (id, shortId:short_id, name, state, moderation)`
      )
      .eq("gm_id", params.id)
      .order("id")
      .order("id", { referencedTable: "calendars" })
      .overrideTypes<AccountWorld[], { merge: false }>(),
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
    account: {
      ...toModeratedAccount(account.data),
      isStaff: account.data.isStaff,
      hasProfile: account.data.hasProfile
    },
    worlds: worlds.data,
    reports: reports.data,
    reportedItems: groupReports(contentReports.data.reverse()),
    history: history.data
  }
})
