import {
  MODERATION_NOTE_MAX,
  moderationIssues,
  richTextLength,
  type ContentTarget,
  type ModerationAction
} from "@@/models/Moderation"

export function useModerationDecision(onDone: () => unknown) {
  const { t } = useI18n()
  const { moderate } = useModeration()

  const note = ref("")
  const editorKey = ref(0)
  const noteLength = computed(() => richTextLength(note.value))

  const {
    sending,
    issue: noteIssue,
    submit
  } = useModerationSubmit({
    issueCodes: ["note_required", "too_long"],
    refusalText: (code) =>
      t(`admin.detail.errors.${code === "target_not_found" ? code : "unknown"}`),
    onDone: () => {
      note.value = ""
      editorKey.value++
      return onDone()
    }
  })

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

    await submit(
      key,
      () => moderate({ ...request, note: noteLength.value ? note.value : undefined }),
      t(`admin.detail.done.${action}`)
    )
  }

  return { note, editorKey, sending, noteIssue, noteLength, decide }
}
