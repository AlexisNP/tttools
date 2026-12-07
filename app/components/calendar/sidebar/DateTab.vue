<script lang="ts" setup>
import type { AcceptableValue } from "reka-ui"
import type { RPGDate } from "@@/models/Date"
import { PhArrowRight, PhCalendarCheck, PhMinus, PhPlus } from "@phosphor-icons/vue"
import { isRegularMonth } from "@@/models/CalendarMonth"
import { compareEraDates, eraOf, plainYear } from "@@/models/Era"
import { describeRelativeDate, stepMonth } from "#shared/utils/calendar"

/**
 * The sidebar's date tab: the sidebar's date, picked field by field or stepped a day, a month
 * or a year at a time, how far it is from the current date, and the jump to it. Moving the date
 * moves nothing else: only the jump moves the view, and selects the date. Today, the calendar's
 * current date, has its own jump, which brings the sidebar's date back to it too.
 */
const { t, locale } = useI18n()
const {
  setSidebarDate,
  shiftDate,
  jumpToDate,
  getVisibleMonths,
  getMonthDays,
  getEraYear,
  formatEraYear,
  getRelativeString,
  getDifferenceInDays,
  areDatesIdentical,
  jumpToDefaultDate
} = useCalendar()
const { closeSidebar } = useUiStore()
const {
  sidebarDate,
  defaultDate,
  selectedDate,
  currentRPGDate,
  hasEras,
  spans,
  frame,
  sortedMonths
} = storeToRefs(useCalendar())

/* Steps */

function stepYear(step: 1 | -1) {
  setSidebarDate(shiftDate(sidebarDate.value, { amount: step, unit: "years" }))
}

/** Through every month with days, blocks of extra days included, as the month arrows go */
function stepMonthBy(step: 1 | -1) {
  setSidebarDate(stepMonth(sidebarDate.value, step, frame.value))
}

function stepDay(step: 1 | -1) {
  setSidebarDate(shiftDate(sidebarDate.value, { amount: step, unit: "days" }))
}

/* Era and year */

/** The era choice for plain years, outside every era */
const NO_ERA = "none"

/**
 * The era whose count the year field uses: its rank in `spans`, or `NO_ERA`. It follows the
 * date, unless the date was set from the year field: picking another era keeps the year's number.
 */
const eraChoice = ref<string>(NO_ERA)
const chosenSpan = computed(() =>
  eraChoice.value === NO_ERA ? undefined : spans.value[Number(eraChoice.value)]
)

/** The date's year in the chosen era's count */
const shownYear = (): number => sidebarDate.value.year - (chosenSpan.value?.offset ?? 0)

/**
 * The year field's text, kept as typed (empty, or a lone minus sign, while typing): the date's
 * year follows it whenever it reads as a whole number
 */
const yearText = ref<string>("")

function syncWithDate() {
  const span = eraOf(sidebarDate.value, spans.value)
  eraChoice.value = span ? String(spans.value.indexOf(span)) : NO_ERA
  yearText.value = String(shownYear())
}
syncWithDate()

/** The date the year field or the era picker set last: they keep their era and text for it */
let setHere: RPGDate | null = null
function setFromYear(date: RPGDate) {
  setSidebarDate(date)
  setHere = sidebarDate.value
}
watch(sidebarDate, (date) => {
  if (date !== setHere) syncWithDate()
})
watch(spans, syncWithDate)

function handleYearInput(value: string | number) {
  yearText.value = String(value)
  const year = Number(value)
  if (String(value).trim() === "" || !Number.isSafeInteger(year)) return
  setFromYear({ ...sidebarDate.value, year: plainYear(year, chosenSpan.value) })
}

/**
 * Reads the year's number in another era's count (or in plain years). The date then moves into
 * that era if it fell outside: to its first day if before it, its last day if after.
 */
function handleEraChange(value: AcceptableValue) {
  const year = shownYear()
  eraChoice.value = String(value)

  const span = chosenSpan.value
  let date: RPGDate = { ...sidebarDate.value, year: plainYear(year, span) }
  if (span && compareEraDates(date, span.era.start) < 0) date = { ...span.era.start }
  if (span?.era.end && compareEraDates(date, span.era.end) > 0) date = { ...span.era.end }

  setFromYear(date)
  yearText.value = String(shownYear())
}

/** The date's year in its own era, when the chosen era's count does not hold the date */
const actualYear = computed<string | null>(() => {
  if (!hasEras.value) return null
  const actual = getEraYear(sidebarDate.value)
  return actual.span === chosenSpan.value ? null : formatEraYear(actual)
})

/* Month and day */

/** The months that have days in the date's year (blocks of leap-only extra days may not) */
const monthOptions = computed(() => getVisibleMonths(sidebarDate.value.year))

function handleMonthChange(value: AcceptableValue) {
  setSidebarDate({ ...sidebarDate.value, month: Number(value) })
}

/** Days of the date's month in its year, leap days and an era's cut included */
const dayCount = computed(() => getMonthDays(sidebarDate.value.month, sidebarDate.value.year))

/** A day past the month's usual length: it only exists in the years a leap rule adds it */
const isLeapDay = (day: number) =>
  day > (sortedMonths.value[sidebarDate.value.month]?.days ?? Infinity)

function handleDayChange(value: AcceptableValue) {
  setSidebarDate({ ...sidebarDate.value, day: Number(value) })
}

/* Distance and jump */

/**
 * How far the date is from the current date: "In 3 years and 2 months", with the days counted
 * too when it is said in months or years ("· 1,140 days")
 */
const distance = computed<string>(() => {
  const relative = getRelativeString(defaultDate.value, sidebarDate.value)
  const { key } = describeRelativeDate(defaultDate.value, sidebarDate.value, frame.value)
  if (!/^x(Months|Years)/.test(key)) return relative

  const days = Math.abs(getDifferenceInDays(defaultDate.value, sidebarDate.value))
  const count = new Intl.NumberFormat(locale.value).format(days)
  return `${relative} · ${t("entity.calendar.date.duration.days", { count }, days)}`
})

/** In the sheet, the jump closes it: the calendar is what to see next */
function jump() {
  jumpToDate(sidebarDate.value)
  closeSidebar()
}

/** Nothing to do when the date's month is viewed and the date selected already */
const isAtDate = computed(
  () =>
    currentRPGDate.value.month === sidebarDate.value.month &&
    currentRPGDate.value.year === sidebarDate.value.year &&
    areDatesIdentical(selectedDate.value, sidebarDate.value)
)

/** Like the jump: in the sheet, it closes it */
function jumpToToday() {
  jumpToDefaultDate()
  closeSidebar()
}

/** Nothing to do when today's month is viewed, today selected and the sidebar's date already */
const isAtToday = computed(
  () =>
    currentRPGDate.value.month === defaultDate.value.month &&
    currentRPGDate.value.year === defaultDate.value.year &&
    areDatesIdentical(selectedDate.value, defaultDate.value) &&
    areDatesIdentical(sidebarDate.value, defaultDate.value)
)
</script>

<template>
  <div class="grid gap-4">
    <div class="grid gap-2">
      <UiSelect v-if="hasEras" :model-value="eraChoice" @update:model-value="handleEraChange">
        <UiSelectTrigger
          :aria-label="$t('entity.calendar.eras.label')"
          data-testid="sidebar-date-era"
        >
          <UiSelectValue />
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectGroup class="max-h-[50vh]">
            <UiSelectItem :value="NO_ERA">
              {{ $t("entity.calendar.eras.plainYears") }}
            </UiSelectItem>
            <UiSelectItem
              v-for="(span, rank) in spans"
              :key="`sidebar-era-${span.index}`"
              :value="rank.toString()"
            >
              {{ span.era.name }} ({{ span.era.acronym }})
            </UiSelectItem>
          </UiSelectGroup>
        </UiSelectContent>
      </UiSelect>

      <div class="grid grid-cols-[auto_1fr_auto] gap-1">
        <UiButton
          variant="outline"
          size="icon"
          :aria-label="$t('entity.calendar.years.prevSingular')"
          data-testid="sidebar-date-year-prev"
          @click="stepYear(-1)"
        >
          <PhMinus size="16" weight="bold" />
        </UiButton>
        <UiInput
          :model-value="yearText"
          type="number"
          :aria-label="$t('entity.calendar.sidebar.year')"
          data-testid="sidebar-date-year"
          @update:model-value="handleYearInput"
        />
        <UiButton
          variant="outline"
          size="icon"
          :aria-label="$t('entity.calendar.years.nextSingular')"
          data-testid="sidebar-date-year-next"
          @click="stepYear(1)"
        >
          <PhPlus size="16" weight="bold" />
        </UiButton>
      </div>

      <p
        v-if="actualYear"
        class="text-xs text-muted-foreground"
        data-testid="sidebar-date-era-year"
      >
        {{ $t("entity.calendar.eras.yearIs", { year: actualYear }) }}
      </p>

      <div class="grid grid-cols-[auto_1fr_auto] gap-1">
        <UiButton
          variant="outline"
          size="icon"
          :aria-label="$t('entity.calendar.months.prevSingular')"
          data-testid="sidebar-date-month-prev"
          @click="stepMonthBy(-1)"
        >
          <PhMinus size="16" weight="bold" />
        </UiButton>
        <UiSelect :model-value="String(sidebarDate.month)" @update:model-value="handleMonthChange">
          <UiSelectTrigger
            :aria-label="$t('entity.calendar.sidebar.month')"
            data-testid="sidebar-date-month"
          >
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectGroup class="max-h-[50vh]">
              <UiSelectItem
                v-for="{ month, index } in monthOptions"
                :key="`sidebar-month-${index}`"
                :value="index.toString()"
              >
                {{ month.name }}
                <span v-if="!isRegularMonth(month)" class="text-muted-foreground">
                  · {{ $t("entity.calendar.months.extraDays") }}
                </span>
              </UiSelectItem>
            </UiSelectGroup>
          </UiSelectContent>
        </UiSelect>
        <UiButton
          variant="outline"
          size="icon"
          :aria-label="$t('entity.calendar.months.nextSingular')"
          data-testid="sidebar-date-month-next"
          @click="stepMonthBy(1)"
        >
          <PhPlus size="16" weight="bold" />
        </UiButton>
      </div>

      <div class="grid grid-cols-[auto_1fr_auto] gap-1">
        <UiButton
          variant="outline"
          size="icon"
          :aria-label="$t('entity.calendar.sidebar.previousDay')"
          data-testid="sidebar-date-day-prev"
          @click="stepDay(-1)"
        >
          <PhMinus size="16" weight="bold" />
        </UiButton>
        <UiSelect :model-value="String(sidebarDate.day)" @update:model-value="handleDayChange">
          <UiSelectTrigger
            :aria-label="$t('entity.calendar.sidebar.day')"
            data-testid="sidebar-date-day"
          >
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectGroup class="max-h-[50vh]">
              <UiSelectItem
                v-for="day in dayCount"
                :key="`sidebar-day-${day}`"
                :value="day.toString()"
              >
                {{ $t("entity.calendar.sidebar.dayNumber", { day }) }}
                <span v-if="isLeapDay(day)" class="text-muted-foreground">
                  · {{ $t("entity.calendar.months.leapDay") }}
                </span>
              </UiSelectItem>
            </UiSelectGroup>
          </UiSelectContent>
        </UiSelect>
        <UiButton
          variant="outline"
          size="icon"
          :aria-label="$t('entity.calendar.sidebar.nextDay')"
          data-testid="sidebar-date-day-next"
          @click="stepDay(1)"
        >
          <PhPlus size="16" weight="bold" />
        </UiButton>
      </div>
    </div>

    <div class="grid gap-2">
      <UiButton
        class="w-full gap-1.5"
        :disabled="isAtDate"
        data-testid="calendar-sidebar-jump-date"
        @click="jump"
      >
        <PhArrowRight size="18" aria-hidden="true" />
        {{ $t("entity.calendar.sidebar.jumpToDate") }}
      </UiButton>
      <UiButton
        variant="secondary"
        class="w-full gap-1.5"
        :disabled="isAtToday"
        data-testid="calendar-sidebar-jump-today"
        @click="jumpToToday"
      >
        <PhCalendarCheck size="18" aria-hidden="true" />
        {{ $t("entity.calendar.sidebar.today") }}
      </UiButton>
    </div>

    <hr class="border-border" />

    <dl class="grid gap-0.5 text-sm">
      <dt class="text-muted-foreground">{{ $t("entity.calendar.sidebar.fromCurrent") }}</dt>
      <dd data-testid="sidebar-date-distance">{{ distance }}</dd>
    </dl>
  </div>
</template>
