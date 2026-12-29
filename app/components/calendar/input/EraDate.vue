<script lang="ts" setup>
import { PhCaretDown } from "@phosphor-icons/vue"
import { isRegularMonth, type CalendarMonth } from "@@/models/CalendarMonth"
import { YEAR_MAX, isYearInRange } from "@@/models/Date"
import { eraCalendar } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import { cn } from "~/lib/utils"
import { clickable, focusRing, ghostHover, invalidEdge, solidHover } from "~/lib/interactive"
import { eraMonthIndex, type FormEraDate } from "~/utils/calendar/eraForm"

/**
 * An era's start or end: a day of a month, shown as "12 Jalen", and a plain year. The panel
 * lists the months, and the days the one picked has in the date's year, leap days included.
 * It works from the form's months alone, not from the calendar store (the Create form has no
 * calendar loaded).
 */
const date = defineModel<FormEraDate>({ required: true })

const props = defineProps<{
  /** The form's months, in calendar order */
  months: CalendarMonth[]
  /** The form's leap rules, months by index */
  leapRules?: LeapRule[]
  /** What the date is, for screen readers: "Start of Âge des Lunes" */
  label: string
  id?: string
  /** Whether the day and month are wrong */
  invalid?: boolean
}>()

const { t } = useI18n()
const uid = useId()

const open = ref(false)
/** The month whose days the panel shows: the date's own when it opens */
const shownMonth = ref(0)

const monthIndex = computed(() => eraMonthIndex(date.value, props.months))
const calendar = computed(() => eraCalendar(props.months, props.leapRules ?? []))
const year = computed(() => Number(date.value.year) || 0)

watch(open, (isOpen) => {
  if (isOpen) shownMonth.value = Math.max(0, monthIndex.value)
})

const dayLabel = computed(() => `${date.value.day} ${date.value.month.name}`)

/** The shown month's days in the date's year */
const shownDays = computed(() => calendar.value.monthDays(shownMonth.value, year.value))

/** A day past the month's usual length: only there in some years */
function isLeapDay(day: number): boolean {
  return day > (props.months[shownMonth.value]?.days ?? Infinity)
}

function isSelected(day: number): boolean {
  return shownMonth.value === monthIndex.value && day === Number(date.value.day)
}

function pick(day: number) {
  const month = props.months[shownMonth.value]
  if (!month) return
  date.value.month = month
  date.value.day = day
  open.value = false
}
</script>

<template>
  <div class="flex gap-2">
    <UiPopover v-model:open="open">
      <UiPopoverTrigger as-child>
        <UiButton
          :id
          type="button"
          variant="outline"
          class="h-9 min-w-0 flex-1 justify-between font-normal"
          :class="cn({ [invalidEdge]: invalid })"
          :aria-label="`${label}: ${dayLabel}`"
          data-testid="era-date-day"
        >
          <span class="truncate">{{ dayLabel }}</span>
          <PhCaretDown size="14" class="shrink-0 opacity-50" aria-hidden="true" />
        </UiButton>
      </UiPopoverTrigger>
      <UiPopoverContent align="start" side="bottom" class="w-auto p-2">
        <div class="flex gap-2" data-testid="era-date-panel">
          <ul
            class="grid content-start gap-0.5 max-h-60 w-28 overflow-y-auto pr-1"
            :aria-label="t('entity.calendar.eras.dateMonth')"
          >
            <li v-for="(option, index) in months" :key="`${uid}-month-${index}`">
              <button
                type="button"
                class="w-full truncate rounded-sm px-2 py-1 text-left text-sm"
                :class="cn(clickable, focusRing, index === shownMonth ? solidHover : ghostHover)"
                :aria-pressed="index === shownMonth"
                data-testid="era-date-month"
                @click="shownMonth = index"
              >
                {{ option.name }}
                <span v-if="!isRegularMonth(option)" class="sr-only">
                  · {{ t("entity.calendar.months.extraDays") }}
                </span>
              </button>
            </li>
          </ul>

          <div
            v-if="shownDays"
            class="grid grid-cols-7 content-start gap-0.5"
            :aria-label="months[shownMonth]?.name"
            role="group"
          >
            <button
              v-for="day in shownDays"
              :key="`${uid}-day-${day}`"
              type="button"
              class="size-7 rounded-full text-xs transition-colors"
              :class="
                cn(clickable, focusRing, isSelected(day) ? solidHover : ghostHover, {
                  'leap-day border border-dashed border-muted-foreground/60': isLeapDay(day)
                })
              "
              :aria-pressed="isSelected(day)"
              :title="isLeapDay(day) ? t('entity.calendar.months.leapDay') : undefined"
              data-testid="era-date-day-option"
              @click="pick(day)"
            >
              {{ day }}
            </button>
          </div>
          <p v-else class="w-40 text-sm text-muted-foreground" data-testid="era-date-no-days">
            {{ t("entity.calendar.eras.noDaysThatYear", { year }) }}
          </p>
        </div>
      </UiPopoverContent>
    </UiPopover>

    <UiInput
      v-model="date.year"
      type="number"
      :min="-YEAR_MAX"
      :max="YEAR_MAX"
      step="1"
      :aria-invalid="!isYearInRange(date.year) || undefined"
      class="h-9 w-24 shrink-0"
      :aria-label="`${label}: ${t('entity.calendar.years.nameSingular')}`"
      data-testid="era-date-year"
    />
  </div>
</template>
