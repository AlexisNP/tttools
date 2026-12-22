<script setup lang="ts">
import { BAN_DAYS, MODERATION_NOTE_MAX, REASON_GROUPS, richTextLength } from "@@/models/Moderation"
import {
  BAN_REASON_GROUPS,
  DEFINITIVE,
  withGroupReasons,
  type FormBan,
  type FormBanIssue
} from "../../utils/banForm"

const { issues, mayBanForGood, isChange } = defineProps<{
  issues: FormBanIssue[]
  mayBanForGood: boolean
  isChange: boolean
}>()

const form = defineModel<FormBan>({ required: true })

const { t } = useI18n()

const reasonsField = useTemplateRef<HTMLElement>("reasonsField")
const durationField = useTemplateRef<HTMLElement>("durationField")
const noteField = useTemplateRef<HTMLElement>("noteField")

const issueOf = (field: FormBanIssue["field"]) => issues.find((issue) => issue.field === field)
const reasonIssue = computed(() => issueOf("reasons"))
const durationIssue = computed(() => issueOf("duration"))
const noteIssue = computed(() => issueOf("note"))
const noteLength = computed(() => richTextLength(form.value.note))

const durations = computed(() => [
  ...BAN_DAYS.map((days) => ({
    value: String(days),
    label: t("admin.account.days", { count: days }, days)
  })),
  ...(mayBanForGood ? [{ value: DEFINITIVE, label: t("admin.account.definitive") }] : [])
])

function focusFirstIssue() {
  const controls = {
    reasons: () => reasonsField.value?.querySelector("button"),
    duration: () => durationField.value?.querySelector<HTMLElement>('[role="radio"]'),
    note: () => noteField.value?.querySelector<HTMLElement>('[role="textbox"]')
  }
  const [issue] = issues
  if (issue) controls[issue.field]()?.focus()
}

defineExpose({ focusFirstIssue })
</script>

<template>
  <div class="grid gap-5">
    <fieldset
      ref="reasonsField"
      class="grid min-w-0 gap-3"
      :aria-describedby="reasonIssue ? 'ban-reasons-error ban-reasons-hint' : 'ban-reasons-hint'"
      data-testid="ban-reasons"
    >
      <legend class="text-sm font-medium">{{ t("admin.account.reasons") }}</legend>
      <p id="ban-reasons-hint" class="text-caption text-muted-foreground">
        {{ t("admin.account.reasonsHint") }}
      </p>
      <div v-for="group in BAN_REASON_GROUPS" :key="group" class="grid gap-1.5">
        <p :id="`ban-group-${group}`" class="text-caption text-muted-foreground">
          {{ t(`admin.account.groups.${group}`) }}
        </p>
        <UiToggleGroup
          type="multiple"
          :model-value="form.reasons.filter((r) => REASON_GROUPS[group].some((g) => g === r))"
          :aria-labelledby="`ban-group-${group}`"
          class="flex-wrap justify-start gap-1.5"
          @update:model-value="form = withGroupReasons(form, group, $event as string[])"
        >
          <UiToggleGroupItem
            v-for="reason in REASON_GROUPS[group]"
            :key="reason"
            :value="reason"
            class="h-auto min-h-7 rounded-sm border border-foreground px-2.5 py-1 font-normal"
            :data-testid="`ban-reason-${reason}`"
          >
            {{ t(`report.reasons.${reason}`) }}
          </UiToggleGroupItem>
        </UiToggleGroup>
      </div>
      <FieldError v-if="reasonIssue" id="ban-reasons-error" data-testid="ban-reasons-error">
        {{ t("admin.account.reasonRequired") }}
      </FieldError>
    </fieldset>

    <div ref="durationField" class="grid gap-3" data-testid="ban-duration">
      <p id="ban-duration-label" class="text-sm font-medium">{{ t("admin.account.duration") }}</p>
      <UiRadioGroup
        :model-value="form.duration"
        aria-labelledby="ban-duration-label"
        :aria-describedby="
          [durationIssue && 'ban-duration-error', isChange && 'ban-duration-hint']
            .filter(Boolean)
            .join(' ') || undefined
        "
        :aria-invalid="durationIssue ? 'true' : undefined"
        class="grid-cols-2 gap-3"
        @update:model-value="form = { ...form, duration: $event as FormBan['duration'] }"
      >
        <div v-for="{ value, label } in durations" :key="value" class="flex items-center gap-2">
          <UiRadioGroupItem
            :id="`ban-duration-${value}`"
            :value
            :data-testid="`ban-duration-${value}`"
          />
          <UiLabel :for="`ban-duration-${value}`" class="font-normal">{{ label }}</UiLabel>
        </div>
      </UiRadioGroup>
      <FieldError v-if="durationIssue" id="ban-duration-error" data-testid="ban-duration-error">
        {{ t("admin.account.durationRequired") }}
      </FieldError>
      <p v-if="isChange" id="ban-duration-hint" class="text-caption text-muted-foreground">
        {{ t("admin.account.durationHint") }}
      </p>
    </div>

    <div ref="noteField" class="grid gap-2" data-testid="ban-note">
      <span id="ban-note-label" class="text-sm font-medium">{{ t("admin.account.note") }}</span>
      <InputEditor
        :model-value="form.note"
        disable-headings
        labelledby="ban-note-label"
        :describedby="noteIssue ? 'ban-note-error ban-note-hint' : 'ban-note-hint'"
        :invalid="!!noteIssue"
        @update:model-value="form = { ...form, note: String($event ?? '') }"
      />
      <FieldError v-if="noteIssue" id="ban-note-error" data-testid="ban-note-error">
        {{
          noteIssue.code === "too_long"
            ? t("admin.detail.errors.too_long")
            : t("admin.account.noteRequired")
        }}
      </FieldError>
      <p id="ban-note-hint" class="text-caption text-muted-foreground">
        {{ t("admin.account.noteHint", { count: noteLength, max: MODERATION_NOTE_MAX }) }}
      </p>
    </div>
  </div>
</template>
