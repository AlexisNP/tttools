import type { AccountDecision, BanRequest } from "@@/models/Moderation"

const REFUSAL_CODES = [
  "account_not_found",
  "no_public_name",
  "no_open_report",
  "own_account",
  "staff_account",
  "not_banned",
  "duration_not_allowed",
  "admins_only"
]

export function useModerationAccountDecision(onDone: () => unknown) {
  const { t } = useI18n()
  const { moderateAccount, banAccount, unbanAccount } = useModeration()

  const {
    sending,
    issue: banIssue,
    submit
  } = useModerationSubmit({
    issueCodes: ["reason_required", "note_required", "too_long"],
    refusalText: (code) =>
      code && REFUSAL_CODES.includes(code)
        ? t(`admin.account.errors.${code}`)
        : t("admin.detail.errors.unknown"),
    onDone
  })

  function decideAccount(accountId: string, action: AccountDecision) {
    return submit(
      action,
      () => moderateAccount({ accountId, action }),
      t(`admin.account.done.${action}`)
    )
  }

  function ban(request: BanRequest, done: "ban" | "change") {
    return submit("ban", () => banAccount(request), t(`admin.account.done.${done}`))
  }

  function unban(accountId: string) {
    return submit("unban", () => unbanAccount({ accountId }), t("admin.account.done.unban"))
  }

  return { sending, banIssue, decideAccount, ban, unban }
}
