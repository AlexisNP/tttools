<script lang="ts" setup>
import { PhPlus, PhTrash } from "@phosphor-icons/vue"
import { isRegularMonth, type CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { LEAP_MAX_DAYS, LEAP_MAX_EVERY, LEAP_MAX_RULES, leapRuleIssues } from "@@/models/LeapRule"
import { calendarFrame, daysInYear, isLeapYear } from "#shared/utils/calendar"
import {
  invalidLeapRuleFields,
  isValidFormLeapRule,
  leapRuleMonthIndex,
  toLeapRules,
  type FormLeapRule
} from "~/utils/calendar/leapRuleForm"

/**
 * A calendar's leap rules: which month gains (or loses) days, how many, every how many years.
 * A preview lists the next leap years from today's, with their length.
 */
const rules = defineModel<FormLeapRule[]>({ required: true })

const props = defineProps<{
  /** The calendar's months, in calendar order */
  months: CalendarMonth[]
  /** The calendar's today: the preview starts from its year */
  today: RPGDate
}>()

const { t } = useI18n()
const id = useId()

/** Leap years listed in the preview, and how far ahead to look for them */
const PREVIEW_YEARS = 4
const PREVIEW_HORIZON = 10_000

// A removed month takes its rules with it
watch(
  () => [...props.months],
  (months) => {
    if (rules.value.some((rule) => leapRuleMonthIndex(rule, months) < 0)) {
      rules.value = rules.value.filter((rule) => leapRuleMonthIndex(rule, months) >= 0)
    }
  }
)

const isFull = computed(() => rules.value.length >= LEAP_MAX_RULES)

function addRule() {
  // A Gregorian-like default: one more day every 4 years, on the first regular month
  const month = props.months.find((m) => isRegularMonth(m)) ?? props.months[0]
  if (!month || isFull.value) return
  rules.value.push({ month, days: 1, every: 4, year: 0 })
}

function removeRule(index: number) {
  rules.value.splice(index, 1)
}

const allValid = computed(() => rules.value.every(isValidFormLeapRule))

/** The rules as stored, months by index (only once every rule's numbers are valid) */
const storedRules = computed(() => (allValid.value ? toLeapRules(rules.value, props.months) : []))

/** Months these rules leave too short in some years */
const tooShortMonths = computed(() =>
  leapRuleIssues(props.months, storedRules.value).flatMap((issue) =>
    issue.code === "month_too_short" ? [props.months[issue.month]?.name ?? ""] : []
  )
)

/** The next leap years from today's year, with their length */
const preview = computed(() => {
  if (!allValid.value || !storedRules.value.length) return null
  const frame = calendarFrame(
    props.months.map((month, position) => ({ ...month, position })),
    storedRules.value
  )

  const from = Number(props.today.year) || 0
  const years: { year: number; days: number }[] = []
  for (let year = from; year < from + PREVIEW_HORIZON && years.length < PREVIEW_YEARS; year++) {
    if (isLeapYear(year, frame)) years.push({ year, days: daysInYear(year, frame) })
  }
  return { years, average: Math.round(frame.averageDaysPerYear * 100) / 100 }
})

/** A wrong number points to the message under the rules */
function fieldError(rule: FormLeapRule, field: "days" | "every" | "year") {
  return invalidLeapRuleFields(rule).includes(field)
    ? { "aria-invalid": true, "aria-describedby": `${id}-invalid` }
    : {}
}

/** The month select works with strings: a rule's month as its index in the list */
function monthValue(rule: FormLeapRule): string {
  return String(leapRuleMonthIndex(rule, props.months))
}
function setMonth(rule: FormLeapRule, value: unknown) {
  const month = props.months[Number(value)]
  if (month) rule.month = month
}
</script>

<template>
  <div class="grid gap-4">
    <p class="text-sm text-muted-foreground">
      {{ t("entity.calendar.leapRules.description") }}
    </p>

    <ul class="grid gap-2" data-testid="leap-rules">
      <li
        v-for="(rule, index) in rules"
        :key="`leap-rule-${index}`"
        class="flex flex-wrap items-center gap-2 rounded-md bg-muted p-2"
        data-testid="leap-rule"
      >
        <UiSelect
          :model-value="monthValue(rule)"
          @update:model-value="(value) => setMonth(rule, value)"
        >
          <UiSelectTrigger
            class="h-8 w-auto min-w-32"
            :aria-label="t('entity.calendar.leapRules.month')"
          >
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem
              v-for="(month, monthIndex) in months"
              :key="`${id}-month-${monthIndex}`"
              :value="String(monthIndex)"
            >
              {{ month.name }}
            </UiSelectItem>
          </UiSelectContent>
        </UiSelect>

        <UiInput
          v-model="rule.days"
          type="number"
          step="1"
          :min="-LEAP_MAX_DAYS"
          :max="LEAP_MAX_DAYS"
          class="h-8 w-20"
          :aria-label="t('entity.calendar.leapRules.days')"
          v-bind="fieldError(rule, 'days')"
          data-testid="leap-rule-days"
        />
        <span class="text-sm">{{ t("entity.calendar.leapRules.daysUnit") }}</span>
        <span class="text-sm">{{ t("entity.calendar.leapRules.everyText") }}</span>
        <UiInput
          v-model="rule.every"
          type="number"
          step="1"
          min="1"
          :max="LEAP_MAX_EVERY"
          class="h-8 w-24"
          :aria-label="t('entity.calendar.leapRules.every')"
          v-bind="fieldError(rule, 'every')"
          data-testid="leap-rule-every"
        />
        <span class="text-sm">{{ t("entity.calendar.leapRules.yearsText") }}</span>
        <UiInput
          v-model="rule.year"
          type="number"
          step="1"
          class="h-8 w-28"
          :aria-label="t('entity.calendar.leapRules.year')"
          v-bind="fieldError(rule, 'year')"
          data-testid="leap-rule-year"
        />

        <UiButton
          type="button"
          variant="ghost"
          size="icon-xs"
          class="ml-auto rounded-full shrink-0"
          :aria-label="t('entity.calendar.leapRules.deleteOne')"
          @click="removeRule(index)"
        >
          <PhTrash size="16" />
        </UiButton>
      </li>
    </ul>

    <p v-if="!rules.length" class="text-center italic text-muted-foreground">
      {{ t("entity.calendar.leapRules.none") }}
    </p>

    <div>
      <UiButton
        type="button"
        variant="secondary"
        size="sm"
        :disabled="isFull || !months.length"
        data-testid="add-leap-rule"
        @click="addRule"
      >
        <PhPlus size="16" />
        {{ t("entity.calendar.leapRules.add") }}
      </UiButton>
    </div>

    <p v-if="isFull" class="text-sm text-muted-foreground">
      {{ t("entity.calendar.leapRules.full", { max: LEAP_MAX_RULES }) }}
    </p>
    <FieldError v-if="!allValid" :id="`${id}-invalid`" data-testid="leap-rules-invalid">
      {{ t("entity.calendar.leapRules.invalid") }}
    </FieldError>
    <FieldError
      v-for="name in tooShortMonths"
      :key="`too-short-${name}`"
      data-testid="leap-rules-too-short"
    >
      {{ t("entity.calendar.leapRules.tooShort", { month: name }) }}
    </FieldError>

    <div
      v-if="preview"
      class="grid gap-1 rounded-md border border-border p-3 text-sm"
      data-testid="leap-preview"
    >
      <p class="font-semibold">{{ t("entity.calendar.leapRules.previewTitle") }}</p>
      <ul v-if="preview.years.length" class="flex flex-wrap gap-x-4 gap-y-1">
        <li v-for="{ year, days } in preview.years" :key="`preview-${year}`">
          {{ t("entity.calendar.leapRules.previewYear", { year, days }) }}
        </li>
      </ul>
      <p v-else class="text-muted-foreground">
        {{ t("entity.calendar.leapRules.previewNone", { years: PREVIEW_HORIZON }) }}
      </p>
      <p class="text-muted-foreground">
        {{ t("entity.calendar.leapRules.average", { days: preview.average }) }}
      </p>
    </div>
  </div>
</template>
