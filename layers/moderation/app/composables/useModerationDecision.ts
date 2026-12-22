import {
  MODERATION_NOTE_MAX,
  moderationIssues,
  richTextLength,
  type ModerationAction,
  type ModerationIssue,
  type ContentTarget
} from "@@/models/Moderation"
import type { APIError } from "@@/models/Errors"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const NOTE_CODES: ModerationIssue["code"][] = ["note_required", "too_long"]

export function useModerationDecision(onDone: (action: ModerationAction) => unknown) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { moderate } = useModeration()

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

    sending.value = key
    const { error } = await tryCatch(
      moderate({ ...request, note: noteLength.value ? note.value : undefined })
    )
    sending.value = null

    if (!error) {
      note.value = ""
      editorKey.value++
      toast({
        title: t(`admin.detail.done.${action}`),
        variant: "success",
        duration: ToastLifetime.SHORT
      })
      await onDone(action)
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
      description: t(
        code === "target_not_found"
          ? "admin.detail.errors.target_not_found"
          : "admin.detail.errors.unknown"
      ),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
  }

  return { note, editorKey, sending, noteIssue, noteLength, decide }
}
