<script setup lang="ts">
import { ANNOUNCEMENT_TEXT_MAX, type AnnouncementIssue } from "@@/models/Announcement"
import { richTextLength } from "@@/models/Moderation"
import {
  ANNOUNCEMENT_DURATIONS,
  UNTIL_REMOVED,
  type AnnouncementDuration,
  type FormAnnouncement
} from "../../utils/announcementForm"

const { issues } = defineProps<{ issues: AnnouncementIssue[] }>()

const form = defineModel<FormAnnouncement>({ required: true })

const { t } = useI18n()

const root = useTemplateRef<HTMLElement>("root")

const texts = computed(() =>
  (["textFr", "textEn"] as const).map((field) => ({
    field,
    id: `announcement-${field}`,
    issue: issues.find((issue) => issue.field === field),
    length: richTextLength(form.value[field])
  }))
)

function durationLabel(duration: AnnouncementDuration) {
  if (duration === UNTIL_REMOVED) return t("admin.announcement.untilRemoved")
  const hours = Number(duration)
  return hours < 24
    ? t("admin.announcement.hours", { count: hours }, hours)
    : t("admin.announcement.days", { count: hours / 24 }, hours / 24)
}

function focusFirstIssue() {
  const [issue] = issues
  if (!issue) return
  root.value
    ?.querySelector<HTMLElement>(`[aria-labelledby="announcement-${issue.field}-label"]`)
    ?.focus()
}

defineExpose({ focusFirstIssue })
</script>

<template>
  <div ref="root" class="grid gap-5">
    <p id="announcement-hint" class="max-w-prose text-caption text-muted-foreground">
      {{ t("admin.announcement.hint") }}
    </p>

    <div
      v-for="{ field, id, issue, length } in texts"
      :key="field"
      class="grid gap-2"
      :data-testid="id"
    >
      <span :id="`${id}-label`" class="text-sm font-medium">
        {{ t(`admin.announcement.${field}`) }}
      </span>
      <InputEditor
        :model-value="form[field]"
        links
        single-paragraph
        :labelledby="`${id}-label`"
        :describedby="`${issue ? `${id}-error ` : ''}${id}-count announcement-hint`"
        :invalid="!!issue"
        @update:model-value="form = { ...form, [field]: String($event ?? '') }"
      />
      <FieldError v-if="issue" :id="`${id}-error`" :data-testid="`${id}-error`">
        {{ t(`admin.announcement.errors.${issue.code}`, { max: ANNOUNCEMENT_TEXT_MAX }) }}
      </FieldError>
      <p :id="`${id}-count`" class="text-caption text-muted-foreground">
        {{ t("admin.announcement.count", { count: length, max: ANNOUNCEMENT_TEXT_MAX }) }}
      </p>
    </div>

    <div class="grid gap-3">
      <p id="announcement-duration-label" class="text-sm font-medium">
        {{ t("admin.announcement.duration") }}
      </p>
      <UiRadioGroup
        :model-value="form.duration"
        aria-labelledby="announcement-duration-label"
        class="grid-cols-2 gap-3 sm:grid-cols-3"
        @update:model-value="form = { ...form, duration: $event as AnnouncementDuration }"
      >
        <div
          v-for="duration in ANNOUNCEMENT_DURATIONS"
          :key="duration"
          class="flex items-center gap-2"
        >
          <UiRadioGroupItem
            :id="`announcement-duration-${duration}`"
            :value="duration"
            :data-testid="`announcement-duration-${duration}`"
          />
          <UiLabel :for="`announcement-duration-${duration}`" class="font-normal">
            {{ durationLabel(duration) }}
          </UiLabel>
        </div>
      </UiRadioGroup>
    </div>
  </div>
</template>
