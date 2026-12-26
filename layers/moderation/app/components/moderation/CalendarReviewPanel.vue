<script setup lang="ts">
import { PhCheck, PhCircleNotch, PhEye, PhEyeSlash } from "@phosphor-icons/vue"
import {
  MODERATION_NOTE_MAX,
  type CalendarUnderReview,
  type ModerationAction,
  type ModerationDecision
} from "@@/models/Moderation"

const { calendar, lastDecision } = defineProps<{
  calendar: CalendarUnderReview
  lastDecision: ModerationDecision | null
}>()
const emit = defineEmits<{ done: [] }>()

const { t, locale } = useI18n()
const { note, editorKey, sending, noteIssue, noteLength, decide } = useModerationDecision(() =>
  emit("done")
)

const moderation = computed(() => calendar.moderation)
const hiddenAt = computed(() => moderation.value?.hiddenAt ?? null)
const status = computed(() => moderation.value?.reviewStatus ?? "pending")
const listed = computed(() => status.value === "approved" && !calendar.editedSinceReview)
const canReview = computed(() => calendar.listOnExplore || !!moderation.value?.reviewRequestedAt)

const statusLine = computed(() => {
  if (!calendar.listOnExplore) return t("admin.calendar.ownerUnlisted")
  const reviewedAt = moderation.value?.reviewedAt
  const date = reviewedAt ? formatDateTime(reviewedAt, locale.value) : ""
  if (status.value === "rejected") return t("admin.calendar.rejected", { date })
  if (status.value !== "approved") return ""
  return calendar.editedSinceReview
    ? t("admin.calendar.editedSinceReview")
    : t("admin.calendar.approved", { date })
})

function send(action: ModerationAction) {
  return decide("calendar", calendar.id, action)
}
</script>

<template>
  <aside
    id="review"
    aria-labelledby="review-title"
    class="grid content-start gap-4 rounded-lg border border-border bg-card p-5 md:p-6"
    data-testid="calendar-review-panel"
  >
    <div>
      <Heading id="review-title" level="h2">{{ t("admin.detail.review") }}</Heading>
      <ModerationOtherDecision :decision="lastDecision" :name="calendar.name" />
    </div>

    <p v-if="statusLine" class="text-sm" data-testid="calendar-review-status">{{ statusLine }}</p>

    <template v-if="canReview && !listed">
      <UiButton
        class="gap-2"
        :disabled="!!sending"
        data-testid="calendar-approve"
        @click="send('approve')"
      >
        <PhCircleNotch v-if="sending === 'approve'" class="animate-spin" aria-hidden="true" />
        <PhCheck v-else aria-hidden="true" />
        {{ t("admin.calendar.approve") }}
      </UiButton>
      <p class="text-caption text-muted-foreground">{{ t("admin.calendar.approveHint") }}</p>
    </template>

    <div class="grid gap-2 border-t border-border pt-4">
      <span id="calendar-note-label" class="text-sm font-medium">{{ t("admin.detail.note") }}</span>
      <InputEditor
        :key="editorKey"
        v-model="note"
        disable-headings
        labelledby="calendar-note-label"
        describedby="calendar-note-error calendar-note-hint"
        :invalid="!!noteIssue"
        data-testid="calendar-note"
      />
      <WarningNote
        v-if="noteIssue"
        id="calendar-note-error"
        tone="destructive"
        data-testid="calendar-note-error"
      >
        <p>{{ t(`admin.detail.errors.${noteIssue}`) }}</p>
      </WarningNote>
      <p id="calendar-note-hint" class="text-caption text-muted-foreground">
        {{
          t(`admin.calendar.${canReview ? "noteHint" : "noteHintHide"}`, {
            count: noteLength,
            max: MODERATION_NOTE_MAX
          })
        }}
      </p>
    </div>

    <div class="grid gap-2">
      <UiButton
        v-if="canReview && status !== 'rejected'"
        variant="outline"
        class="gap-2"
        :disabled="!!sending"
        data-testid="calendar-reject"
        @click="send('reject')"
      >
        <PhCircleNotch v-if="sending === 'reject'" class="animate-spin" aria-hidden="true" />
        {{ t("admin.calendar.reject") }}
      </UiButton>
      <UiButton
        v-if="hiddenAt"
        variant="outline"
        class="gap-2"
        :disabled="!!sending"
        data-testid="calendar-restore"
        @click="send('restore')"
      >
        <PhCircleNotch v-if="sending === 'restore'" class="animate-spin" aria-hidden="true" />
        <PhEye v-else aria-hidden="true" />
        {{ t("admin.detail.restore.calendar") }}
      </UiButton>
      <UiButton
        v-else
        variant="destructive"
        class="gap-2"
        :disabled="!!sending"
        data-testid="calendar-hide"
        @click="send('hide')"
      >
        <PhCircleNotch v-if="sending === 'hide'" class="animate-spin" aria-hidden="true" />
        <PhEyeSlash v-else aria-hidden="true" />
        {{ t("admin.detail.hide.calendar") }}
      </UiButton>
    </div>

    <p class="text-caption text-muted-foreground">
      {{
        hiddenAt
          ? t("admin.detail.hiddenSince", { date: formatDateTime(hiddenAt, locale) })
          : t("admin.calendar.explain")
      }}
    </p>
  </aside>
</template>
