<script setup lang="ts">
import { PhCircleNotch, PhEye, PhEyeSlash } from "@phosphor-icons/vue"
import {
  MODERATION_NOTE_MAX,
  moderationIssues,
  richTextLength,
  type ModerationAction,
  type ModerationIssue,
  type ReportDetail
} from "@@/models/Moderation"
import type { APIError } from "@@/models/Errors"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import { textLink } from "@/lib/interactive"
import { detailCalendar } from "../../utils/reportDetail"

const { detail } = defineProps<{ detail: ReportDetail }>()
const emit = defineEmits<{ done: [action: ModerationAction] }>()

const NOTE_CODES: ModerationIssue["code"][] = ["note_required", "too_long"]

const { t, locale } = useI18n()
const { toast } = useToast()
const { moderate } = useModeration()

const note = ref("")
const editorKey = ref(0)
const sending = ref<ModerationAction | null>(null)
const noteIssue = ref<ModerationIssue["code"] | null>(null)

const openCount = computed(() => detail.reports.filter((r) => r.status === "open").length)
const hiddenAt = computed(() => detail.item?.moderation?.hiddenAt ?? null)
const noteLength = computed(() => richTextLength(note.value))
const calendar = computed(() => (detail.target === "event" ? detailCalendar(detail) : null))

watch(note, () => {
  if (noteIssue.value === "note_required" && noteLength.value > 0) noteIssue.value = null
  if (noteIssue.value === "too_long" && noteLength.value <= MODERATION_NOTE_MAX) {
    noteIssue.value = null
  }
})

async function decide(action: ModerationAction) {
  if (sending.value) return
  const request = { target: detail.target, targetId: detail.targetId, action, note: note.value }
  const issue = moderationIssues(request).find((i) => i.field === "note")
  noteIssue.value = issue?.code ?? null
  if (issue) return

  sending.value = action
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
    emit("done", action)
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
</script>

<template>
  <aside
    id="review"
    aria-labelledby="review-title"
    class="grid content-start gap-4 rounded-lg border border-border bg-card p-5 md:p-6"
    data-testid="review-panel"
  >
    <Heading id="review-title" level="h2">{{ t("admin.detail.review") }}</Heading>

    <template v-if="detail.item">
      <div class="grid gap-2">
        <span id="review-note-label" class="text-sm font-medium">{{ t("admin.detail.note") }}</span>
        <InputEditor
          :key="editorKey"
          v-model="note"
          disable-headings
          labelledby="review-note-label"
          describedby="review-note-error review-note-hint"
          :invalid="!!noteIssue"
          data-testid="review-note"
        />
        <WarningNote
          v-if="noteIssue"
          id="review-note-error"
          tone="destructive"
          data-testid="review-note-error"
        >
          <p>{{ t(`admin.detail.errors.${noteIssue}`) }}</p>
        </WarningNote>
        <p id="review-note-hint" class="text-caption text-muted-foreground">
          {{ t("admin.detail.noteHint", { count: noteLength, max: MODERATION_NOTE_MAX }) }}
        </p>
      </div>

      <div class="grid gap-2">
        <UiButton
          v-if="hiddenAt"
          variant="outline"
          class="gap-2"
          :disabled="!!sending"
          data-testid="review-restore"
          @click="decide('restore')"
        >
          <PhCircleNotch v-if="sending === 'restore'" class="animate-spin" aria-hidden="true" />
          <PhEye v-else aria-hidden="true" />
          {{ t(`admin.detail.restore.${detail.target}`) }}
        </UiButton>
        <UiButton
          v-else
          variant="destructive"
          class="gap-2"
          :disabled="!!sending"
          data-testid="review-hide"
          @click="decide('hide')"
        >
          <PhCircleNotch v-if="sending === 'hide'" class="animate-spin" aria-hidden="true" />
          <PhEyeSlash v-else aria-hidden="true" />
          {{ t(`admin.detail.hide.${detail.target}`) }}
        </UiButton>
        <UiButton
          v-if="openCount"
          variant="outline"
          class="gap-2"
          :disabled="!!sending"
          data-testid="review-dismiss"
          @click="decide('dismiss')"
        >
          <PhCircleNotch v-if="sending === 'dismiss'" class="animate-spin" aria-hidden="true" />
          {{ t("admin.detail.dismiss") }}
        </UiButton>
      </div>

      <p class="text-caption text-muted-foreground" data-testid="review-explain">
        {{
          hiddenAt
            ? t("admin.detail.hiddenSince", { date: formatDateTime(hiddenAt, locale) })
            : t(`admin.detail.explain.${detail.target}`)
        }}
      </p>
    </template>

    <template v-else>
      <p class="text-muted-foreground">{{ t(`admin.detail.deleted.${detail.target}`) }}</p>
      <UiButton
        v-if="openCount"
        variant="outline"
        class="gap-2"
        :disabled="!!sending"
        data-testid="review-dismiss"
        @click="decide('dismiss')"
      >
        <PhCircleNotch v-if="sending === 'dismiss'" class="animate-spin" aria-hidden="true" />
        {{ t("admin.detail.dismiss") }}
      </UiButton>
    </template>

    <p v-if="!openCount" class="text-caption text-muted-foreground">
      {{ t("admin.detail.noOpen") }}
    </p>

    <div v-if="calendar" class="grid gap-1.5 border-t border-border pt-4">
      <p class="text-caption font-medium">{{ t("admin.detail.bigger") }}</p>
      <NuxtLink
        :to="`/admin/calendars/${calendar.id}`"
        :class="[textLink, 'w-fit text-sm']"
        data-testid="review-calendar"
      >
        {{ t("admin.detail.reviewCalendar", { name: calendar.name }) }}
      </NuxtLink>
    </div>
  </aside>
</template>
