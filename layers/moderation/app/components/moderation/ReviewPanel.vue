<script setup lang="ts">
import { PhCircleNotch, PhEye, PhEyeSlash } from "@phosphor-icons/vue"
import { MODERATION_NOTE_MAX, type ModerationAction, type ReportDetail } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"
import { detailCalendar, detailName } from "../../utils/reportDetail"

const { detail } = defineProps<{ detail: ReportDetail }>()
const emit = defineEmits<{ done: [action: ModerationAction] }>()

const { t, locale } = useI18n()
const {
  note,
  editorKey,
  sending,
  noteIssue,
  noteLength,
  decide: send
} = useModerationDecision((action) => emit("done", action))

const openCount = computed(() => detail.reports.filter((r) => r.status === "open").length)
const hiddenAt = computed(() => detail.item?.moderation?.hiddenAt ?? null)
const calendar = computed(() => (detail.target === "event" ? detailCalendar(detail) : null))

const lastDecision = computed(
  () => detail.history.find((entry) => entry.action !== "request_review") ?? null
)

function decide(action: ModerationAction) {
  return send(detail.target, detail.targetId, action)
}
</script>

<template>
  <aside
    id="review"
    aria-labelledby="review-title"
    class="grid content-start gap-4 rounded-lg border border-border bg-card p-5 md:p-6"
    data-testid="review-panel"
  >
    <div>
      <Heading id="review-title" level="h2">{{ t("admin.detail.review") }}</Heading>
      <ModerationOtherDecision :decision="lastDecision" :name="detailName(detail)" />
    </div>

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
