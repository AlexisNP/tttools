import {
  MODERATION_NOTE_MAX,
  moderationIssues,
  richTextLength,
  type AccountDecision,
  type ModerationAction,
  type ModerationIssue,
  type ContentTarget
} from "@@/models/Moderation"
import type { APIError } from "@@/models/Errors"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const NOTE_CODES: ModerationIssue["code"][] = ["note_required", "too_long"]
const ACCOUNT_CODES = ["account_not_found", "no_public_name", "no_open_report", "own_account"]

export function useModerationDecision(onDone: () => unknown) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { moderate, moderateAccount } = useModeration()

  const note = ref("")
  const editorKey = ref(0)
  const sending = ref<string | null>(null)
  const noteIssue = ref<ModerationIssue["code"] | null>(null)
  const noteLength = computed(() => richTextLength(note.value))

  watch(note, () => {
    if (noteIssue.value === "note_required" && noteLength.value > 0) noteIssue.value = null
    if (noteIssue.value === "too_long" && noteLength.value <= MODERATION_NOTE_MAX) {
      noteIssue.value = null
    }
  })

  async function submit(key: string, send: () => Promise<unknown>, done: string) {
    sending.value = key
    const { error } = await tryCatch(send())
    sending.value = null

    if (!error) {
      note.value = ""
      editorKey.value++
      toast({ title: done, variant: "success", duration: ToastLifetime.SHORT })
      await onDone()
      return
    }

    const refusal = (error as { data?: APIError }).data
    const code = refusal?.statusCode === 401 ? refusal.data?.errors?.[0]?.code : undefined
    if (code && (NOTE_CODES as string[]).includes(code)) {
      noteIssue.value = code as ModerationIssue["code"]
      return
    }
    toast({
      title: t("admin.detail.errors.title"),
      description: refusalText(code),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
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
      t(`admin.detail.done.${action}`)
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

  return { note, editorKey, sending, noteIssue, noteLength, decide, decideAccount }
}
