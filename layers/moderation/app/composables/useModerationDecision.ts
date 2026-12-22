import {
  MODERATION_NOTE_MAX,
  moderationIssues,
  richTextLength,
  type AccountDecision,
  type BanRequest,
  type ModerationAction,
  type ModerationIssue,
  type ContentTarget
} from "@@/models/Moderation"
import type { APIError } from "@@/models/Errors"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const NOTE_CODES: ModerationIssue["code"][] = ["note_required", "too_long"]
const BAN_CODES: ModerationIssue["code"][] = ["reason_required", ...NOTE_CODES]
const ACCOUNT_CODES = [
  "account_not_found",
  "no_public_name",
  "no_open_report",
  "own_account",
  "staff_account",
  "not_banned",
  "duration_not_allowed",
  "admins_only"
]
const REFUSAL_STATUSES = [401, 403]

export function useModerationDecision(onDone: () => unknown) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { moderate, moderateAccount, banAccount, unbanAccount } = useModeration()

  const note = ref("")
  const editorKey = ref(0)
  const sending = ref<string | null>(null)
  const noteIssue = ref<ModerationIssue["code"] | null>(null)
  const banIssue = ref<ModerationIssue["code"] | null>(null)
  const noteLength = computed(() => richTextLength(note.value))

  watch(note, () => {
    if (noteIssue.value === "note_required" && noteLength.value > 0) noteIssue.value = null
    if (noteIssue.value === "too_long" && noteLength.value <= MODERATION_NOTE_MAX) {
      noteIssue.value = null
    }
  })

  async function submit(
    key: string,
    send: () => Promise<unknown>,
    done: string,
    onIssue: (code: string) => boolean = () => false
  ): Promise<boolean> {
    sending.value = key
    const { error } = await tryCatch(send())
    sending.value = null

    if (!error) {
      note.value = ""
      editorKey.value++
      toast({ title: done, variant: "success", duration: ToastLifetime.SHORT })
      await onDone()
      return true
    }

    const refusal = (error as { data?: APIError }).data
    const code = REFUSAL_STATUSES.includes(refusal?.statusCode ?? 0)
      ? refusal?.data?.errors?.[0]?.code
      : undefined
    if (code && onIssue(code)) return false
    toast({
      title: t("admin.detail.errors.title"),
      description: refusalText(code),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
    return false
  }

  function keepIssue(issue: Ref<ModerationIssue["code"] | null>, codes: ModerationIssue["code"][]) {
    return (code: string) => {
      const known = codes.find((value) => value === code)
      if (known) issue.value = known
      return !!known
    }
  }

  function refusalText(code: string | undefined): string {
    if (code && ACCOUNT_CODES.includes(code)) return t(`admin.account.errors.${code}`)
    return t(`admin.detail.errors.${code === "target_not_found" ? code : "unknown"}`)
  }

  async function decide(
    target: ContentTarget,
    targetId: number,
    action: ModerationAction,
    key: string = action
  ) {
    if (sending.value) return
    const request = { target, targetId, action, note: note.value }
    const issue = moderationIssues(request).find((i) => i.field === "note")
    noteIssue.value = issue?.code ?? null
    if (issue) return

    await submit(
      key,
      () => moderate({ ...request, note: noteLength.value ? note.value : undefined }),
      t(`admin.detail.done.${action}`),
      keepIssue(noteIssue, NOTE_CODES)
    )
  }

  async function decideAccount(accountId: string, action: AccountDecision) {
    if (sending.value) return
    await submit(
      action,
      () => moderateAccount({ accountId, action }),
      t(`admin.account.done.${action}`)
    )
  }

  async function ban(request: BanRequest, done: "ban" | "change"): Promise<boolean> {
    if (sending.value) return false
    return submit(
      "ban",
      () => banAccount(request),
      t(`admin.account.done.${done}`),
      keepIssue(banIssue, BAN_CODES)
    )
  }

  async function unban(accountId: string) {
    if (sending.value) return
    await submit("unban", () => unbanAccount({ accountId }), t("admin.account.done.unban"))
  }

  return {
    note,
    editorKey,
    sending,
    noteIssue,
    banIssue,
    noteLength,
    decide,
    decideAccount,
    ban,
    unban
  }
}
