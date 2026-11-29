<script lang="ts" setup>
import { PhRepeat } from "@phosphor-icons/vue"
import type { EventRepeat, RepeatUnit } from "@@/models/CalendarEvent"
import { REPEAT_MAX_COUNT, REPEAT_MAX_EVERY } from "@@/models/CalendarEvent"
import type { RPGDate } from "@@/models/Date"
import { eventDateIssues } from "#shared/utils/calendarDate"
import { eventOccurrences } from "#shared/utils/eventRepeat"

/**
 * An event's repeat rule: every N days, months or years, forever, until a date or a number of
 * times. Shows the first dates it gives, and what is wrong with it against the event's dates.
 */
const model = defineModel<EventRepeat | null>()

const props = defineProps<{
  startDate?: RPGDate | null
  endDate?: RPGDate | null
}>()

const { t } = useI18n()
const { getFormattedDateTitle, defaultDate } = useCalendar()
const { sortedMonths } = storeToRefs(useCalendar())
const id = useId()

type End = "never" | "until" | "count"

/** Default number of times when switching to "a number of times" */
const DEFAULT_COUNT = 10
/** Dates listed in the preview */
const PREVIEW_DATES = 3

const unit = computed<RepeatUnit | "none">({
  get: () => model.value?.unit ?? "none",
  set: (value) => {
    model.value = value === "none" ? null : { every: 1, ...model.value, unit: value }
  }
})

const unitText = computed<string>(() =>
  unit.value === "none"
    ? t("entity.calendar.event.repeat.form.none")
    : t(`entity.calendar.event.repeat.form.units.${unit.value}`, every.value)
)

const every = computed<number>({
  get: () => model.value?.every ?? 1,
  set: (value) => {
    if (model.value) model.value = { ...model.value, every: Number(value) }
  }
})

const end = computed<End>({
  get: () => (model.value?.until ? "until" : model.value?.count ? "count" : "never"),
  set: (value) => {
    if (!model.value) return
    model.value = {
      ...model.value,
      until: value === "until" ? { ...(props.startDate ?? defaultDate) } : null,
      count: value === "count" ? DEFAULT_COUNT : null
    }
  }
})

const until = computed<RPGDate | null>({
  get: () => model.value?.until ?? null,
  set: (value) => {
    if (model.value) model.value = { ...model.value, until: value }
  }
})

const count = computed<number>({
  get: () => model.value?.count ?? DEFAULT_COUNT,
  set: (value) => {
    if (model.value) model.value = { ...model.value, count: Number(value) }
  }
})

/** Problems with the rule itself (the event's own dates are checked by their own inputs) */
const issues = computed<string[]>(() => {
  if (!model.value || !props.startDate) return []

  return eventDateIssues(props.startDate, props.endDate, sortedMonths.value, model.value)
    .filter((issue) => issue.field === "repeat" || issue.field === "repeatUntil")
    .map((issue) => t(`entity.calendar.event.editErrors.${issue.field}_${issue.code}`))
})

const isRuleComplete = computed<boolean>(() => {
  const rule = model.value
  if (!rule || !Number.isInteger(rule.every) || rule.every < 1 || rule.every > REPEAT_MAX_EVERY) {
    return false
  }
  return !rule.count || (Number.isInteger(rule.count) && rule.count <= REPEAT_MAX_COUNT)
})

/** "3 Primo 5, 3 Secundo 5, 3 Tertio 5…" */
const preview = computed<string | null>(() => {
  if (!model.value || !props.startDate || issues.value.length || !isRuleComplete.value) return null

  const occurrences = eventOccurrences(
    { startDate: props.startDate, endDate: props.endDate ?? undefined, repeat: model.value },
    props.startDate,
    null,
    sortedMonths.value,
    PREVIEW_DATES + 1
  )
  const dates = occurrences
    .slice(0, PREVIEW_DATES)
    .map((occurrence) => getFormattedDateTitle(occurrence.startDate, true))
    .join(", ")

  return occurrences.length > PREVIEW_DATES ? `${dates}…` : dates
})
</script>

<template>
  <div class="grid gap-2">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <PhRepeat size="18" weight="bold" />

      <template v-if="model">
        <UiLabel :for="`${id}-every`">{{ t("entity.calendar.event.repeat.form.every") }}</UiLabel>
        <UiInput
          :id="`${id}-every`"
          v-model="every"
          type="number"
          :min="1"
          :max="REPEAT_MAX_EVERY"
          step="1"
          required
          class="w-20 h-9"
        />
      </template>

      <UiSelect v-model="unit">
        <UiSelectTrigger
          class="w-auto h-9"
          :aria-label="t('entity.calendar.event.repeat.form.unitLabel')"
        >
          <!-- Own text: the item's label changes with the interval ("month" / "months") -->
          <UiSelectValue>{{ unitText }}</UiSelectValue>
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="none">{{
            t("entity.calendar.event.repeat.form.none")
          }}</UiSelectItem>
          <UiSelectItem v-for="option in ['day', 'month', 'year']" :key="option" :value="option">
            {{ t(`entity.calendar.event.repeat.form.units.${option}`, every) }}
          </UiSelectItem>
        </UiSelectContent>
      </UiSelect>
    </div>

    <div v-if="model" class="ml-8 flex flex-wrap items-center gap-x-4 gap-y-2">
      <UiSelect v-model="end">
        <UiSelectTrigger
          class="w-auto h-9"
          :aria-label="t('entity.calendar.event.repeat.form.endLabel')"
        >
          <UiSelectValue />
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="never">{{
            t("entity.calendar.event.repeat.form.never")
          }}</UiSelectItem>
          <UiSelectItem value="until">{{
            t("entity.calendar.event.repeat.form.until")
          }}</UiSelectItem>
          <UiSelectItem value="count">{{
            t("entity.calendar.event.repeat.form.count")
          }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>

      <CalendarInputRPGDate
        v-if="end === 'until'"
        v-model:model-value="until"
        :initial-date="startDate ?? undefined"
        :required="true"
      />

      <template v-else-if="end === 'count'">
        <UiInput
          :id="`${id}-count`"
          v-model="count"
          type="number"
          :min="1"
          :max="REPEAT_MAX_COUNT"
          step="1"
          required
          class="w-20 h-9"
        />
        <UiLabel :for="`${id}-count`">
          {{ t("entity.calendar.event.repeat.form.times", count) }}
        </UiLabel>
      </template>
    </div>

    <p v-for="issue in issues" :key="issue" class="ml-8 text-sm text-destructive">{{ issue }}</p>
    <p v-if="preview" class="ml-8 text-xs opacity-60">
      {{ t("entity.calendar.event.repeat.form.preview", { dates: preview }) }}
    </p>
  </div>
</template>
