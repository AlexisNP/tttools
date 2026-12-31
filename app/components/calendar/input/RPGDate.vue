<script lang="ts" setup>
import type { AcceptableValue } from "reka-ui"
import { YEAR_MAX, isYearInRange, type RPGDate } from "@@/models/Date"

import { PhXCircle } from "@phosphor-icons/vue"
import { isRegularMonth } from "@@/models/CalendarMonth"
import { compareEraDates, eraOf, plainYear } from "@@/models/Era"
import { fitDateToYear } from "#shared/utils/calendar"
import { cn } from "~/lib/utils"
import { clickable, focusRing, ghostHover, solidHover } from "~/lib/interactive"

const model = defineModel<RPGDate | null>()

const id = useId()

const props = defineProps<{
  initialDate?: RPGDate
  placeholder?: string
  required?: boolean
}>()

const {
  getFormattedDateTitle,
  getMonthName,
  getVisibleMonths,
  getMonthDays,
  getEraYear,
  formatEraYear
} = useCalendar()
const { sortedMonths, frame, hasEras, spans, defaultDate } = storeToRefs(useCalendar())

const popoverOpened = ref<boolean>(false)

const inputPlaceholder = computed<string>(() => {
  if (model.value) {
    return getFormattedDateTitle(model.value, true)
  } else if (props.placeholder) {
    return props.placeholder
  }

  return ""
})

const initialDateValue = props.initialDate ? { ...props.initialDate } : null

const monthTitle = computed<string>(() => {
  if (model.value) {
    return getMonthName(model.value.month)
  }

  return ""
})

const hasValue = computed<boolean>(() => !!model.value)

/** The months that have days in the date's year (blocks of leap-only extra days may not) */
const monthOptions = computed(() => (model.value ? getVisibleMonths(Number(model.value.year)) : []))

/** Days of the date's month in its year, leap days included */
const monthDays = computed(() =>
  model.value ? getMonthDays(Number(model.value.month), Number(model.value.year)) : 0
)

/** A day past the month's usual length: it only exists in the years a leap rule adds it */
const isLeapDay = (day: number) =>
  !!model.value && day > (sortedMonths.value[Number(model.value.month)]?.days ?? Infinity)

/**
 * Another year or month may not have the date's day (a leap day) or month (extra days only in
 * leap years): move to the nearest date that exists, as the day grid offers no other
 */
watch(
  () => model.value && [Number(model.value.year), Number(model.value.month)],
  (now, before) => {
    if (!model.value || !now || !before) return
    const fitted = fitDateToYear(model.value, frame.value)
    if (fitted.month !== Number(model.value.month)) model.value.month = fitted.month
    if (fitted.day !== Number(model.value.day)) model.value.day = fitted.day
  }
)

/** The era choice for plain years, outside every era */
const NO_ERA = "none"

/**
 * The era whose count the year field uses: its rank in `spans`, or `NO_ERA`. It follows the
 * date when the date is replaced or the popover opens; picking another keeps the year's number.
 */
const eraChoice = ref<string>(NO_ERA)
const chosenSpan = computed(() =>
  eraChoice.value === NO_ERA ? undefined : spans.value[Number(eraChoice.value)]
)

const yearOffset = computed(() => chosenSpan.value?.offset ?? 0)

/** The date's year in the chosen era's count */
const shownYear = (): number => (model.value ? Number(model.value.year) - yearOffset.value : 0)

/**
 * The year field's text, kept as typed (empty, or a lone minus sign, while typing): the date's
 * year follows it whenever it reads as a whole number
 */
const yearText = ref<string>("")
const isYearRefused = computed(() => !isYearInRange(Number(yearText.value) + yearOffset.value))

function syncWithDate() {
  const span = model.value ? eraOf(model.value, spans.value) : undefined
  eraChoice.value = span ? String(spans.value.indexOf(span)) : NO_ERA
  yearText.value = model.value ? String(shownYear()) : ""
}
syncWithDate()
watch(() => model.value, syncWithDate)
watch(popoverOpened, (opened) => {
  if (opened) syncWithDate()
})

// The year may change elsewhere (the date fitted, or the parent's): show it, unless the text
// typed already says so
watch(
  () => model.value?.year,
  () => {
    if (model.value && Number(yearText.value) !== shownYear()) {
      yearText.value = String(shownYear())
    }
  }
)

function handleYearInput(value: string | number) {
  yearText.value = String(value)
  const year = Number(value)
  if (!model.value || String(value).trim() === "" || !Number.isInteger(year)) return
  const plain = plainYear(year, chosenSpan.value)
  if (isYearInRange(plain)) model.value.year = plain
}

/**
 * Reads the year's number in another era's count (or in plain years). The date then moves into
 * that era if it fell outside: to its first day if before it, its last day if after.
 */
function handleEraChange(value: AcceptableValue) {
  const year = shownYear()
  eraChoice.value = String(value)
  if (!model.value) return

  const span = chosenSpan.value
  const plain = Math.min(YEAR_MAX, Math.max(-YEAR_MAX, plainYear(year, span)))
  let date: RPGDate = { ...model.value, year: plain }
  if (span && compareEraDates(date, span.era.start) < 0) date = { ...span.era.start }
  if (span?.era.end && compareEraDates(date, span.era.end) > 0) date = { ...span.era.end }

  model.value.year = date.year
  model.value.month = date.month
  model.value.day = date.day
  yearText.value = String(shownYear())
}

/** The date's year in its own era, when the chosen era's count does not hold the date */
const actualYear = computed<string | null>(() => {
  if (!model.value || !hasEras.value) return null
  const actual = getEraYear(model.value)
  return actual.span === chosenSpan.value ? null : formatEraYear(actual)
})

function setModelDay(day: number) {
  if (model.value) {
    model.value.day = day
  }
}

function handleMonthChange(e: AcceptableValue) {
  const monthId = Number(e)

  if (model.value) {
    model.value.month = monthId
  }
}

/**
 * Handle click if the date is null
 */
function handleNullClick() {
  // Early return
  if (model.value) return

  if (!model.value) {
    if (props.initialDate) {
      model.value = initialDateValue
    } else {
      model.value = { ...defaultDate.value }
    }
  }
}

function handleValueReset() {
  // Early return
  if (!model.value) return

  model.value = null
}
</script>

<template>
  <UiPopover v-model:open="popoverOpened">
    <!-- The date opens the popover; the button clearing it sits beside it, not inside the
         trigger: a button cannot hold buttons (screen readers and the keyboard met three) -->
    <div class="flex">
      <UiPopoverTrigger as-child>
        <UiButton
          size="sm"
          variant="outline"
          :class="{
            'text-muted-foreground': !hasValue,
            'rounded-tr-none rounded-br-none': model && !required
          }"
          @click.prevent="handleNullClick"
        >
          {{ inputPlaceholder }}
        </UiButton>
      </UiPopoverTrigger>
      <UiButton
        v-if="model && !required"
        type="button"
        size="sm"
        variant="outline"
        class="rounded-tl-none rounded-bl-none px-2"
        :aria-label="$t('ui.action.clearDate')"
        @click.prevent="handleValueReset"
      >
        <PhXCircle size="14" />
      </UiButton>
    </div>
    <UiPopoverContent v-if="model" align="start" side="bottom">
      <div class="grid grid-cols-2 items-center gap-x-2 gap-y-3">
        <UiSelect @update:model-value="handleMonthChange">
          <UiSelectTrigger>
            <UiSelectValue :placeholder="monthTitle" />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectGroup class="max-h-[50vh]">
              <UiSelectItem
                v-for="{ month, index } in monthOptions"
                :key="`popover-select-item-${id}-${index}`"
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

        <UiInput
          :model-value="yearText"
          type="number"
          :min="-YEAR_MAX - yearOffset"
          :max="YEAR_MAX - yearOffset"
          :aria-invalid="isYearRefused || undefined"
          data-testid="date-year"
          @update:model-value="handleYearInput"
        />

        <template v-if="hasEras">
          <UiSelect :model-value="eraChoice" @update:model-value="handleEraChange">
            <UiSelectTrigger
              class="col-span-2"
              :aria-label="$t('entity.calendar.eras.label')"
              data-testid="date-era"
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
                  :key="`popover-era-${id}-${span.index}`"
                  :value="rank.toString()"
                >
                  {{ span.era.name }} ({{ span.era.acronym }})
                </UiSelectItem>
              </UiSelectGroup>
            </UiSelectContent>
          </UiSelect>

          <p
            v-if="actualYear"
            class="col-span-2 text-xs text-muted-foreground"
            data-testid="date-era-year"
          >
            {{ $t("entity.calendar.eras.yearIs", { year: actualYear }) }}
          </p>
        </template>

        <hr class="col-span-2" />

        <div class="col-span-2">
          <div v-if="monthDays" class="grid grid-cols-7 gap-1">
            <button
              v-for="day in monthDays"
              :key="`popover-day-grid-${id}-${day}`"
              class="aspect-square rounded-full text-[.8em] transition-colors"
              :class="
                cn(clickable, focusRing, day === model.day ? solidHover : ghostHover, {
                  'leap-day border border-dashed border-muted-foreground/60': isLeapDay(day)
                })
              "
              :title="isLeapDay(day) ? $t('entity.calendar.months.leapDay') : undefined"
              @click="setModelDay(day)"
            >
              {{ day }}
            </button>
          </div>
        </div>
      </div>
    </UiPopoverContent>
  </UiPopover>
</template>
