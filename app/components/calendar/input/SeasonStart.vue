<script lang="ts" setup>
import { PhCaretDown } from "@phosphor-icons/vue"
import { isRegularMonth, type CalendarMonth } from "@@/models/CalendarMonth"
import { cn } from "~/lib/utils"
import { clickable, focusRing, ghostHover, invalidEdge, solidHover } from "~/lib/interactive"

/**
 * Where a season starts: a day of a month, shown as "21 Jalen". The panel lists the months,
 * and the days of the one picked, leap days included. It works from the form's months alone,
 * not from the calendar store (the Create form has no calendar loaded).
 */
const month = defineModel<CalendarMonth>("month", { required: true })
/** Day of `month`; none for day 1 */
const day = defineModel<number | undefined>("day")

const props = defineProps<{
  /** The form's months, in calendar order */
  months: CalendarMonth[]
  /** The most days each month gets, leap days included, in calendar order */
  longestDays: number[]
  /** Where the other seasons start (month index, day), which this one cannot take */
  taken: { month: number; day: number; name: string }[]
  id?: string
  invalid?: boolean
}>()

const { t } = useI18n()
const uid = useId()

const open = ref(false)
/** The month whose days the panel shows: the season's own when it opens */
const shownMonth = ref(0)

const monthIndex = computed(() => props.months.findIndex((m) => toRaw(m) === toRaw(month.value)))
const currentDay = computed(() => day.value ?? 1)

watch(open, (isOpen) => {
  if (isOpen) shownMonth.value = Math.max(0, monthIndex.value)
})

const label = computed(() => `${currentDay.value} ${month.value.name}`)

/** The shown month's days: all it ever has (day 1 at least, for an empty block of extra days) */
const shownDays = computed(() => Math.max(1, props.longestDays[shownMonth.value] ?? 1))

/** A day past the month's usual length: only there in some years */
function isLeapDay(dayNumber: number): boolean {
  return dayNumber > (props.months[shownMonth.value]?.days ?? Infinity)
}

/** The other season starting on that day of the shown month, if any */
function takenBy(dayNumber: number): string | undefined {
  return props.taken.find((start) => start.month === shownMonth.value && start.day === dayNumber)
    ?.name
}

function isSelected(dayNumber: number): boolean {
  return shownMonth.value === monthIndex.value && dayNumber === currentDay.value
}

function pick(dayNumber: number) {
  const picked = props.months[shownMonth.value]
  if (!picked) return
  month.value = picked
  day.value = dayNumber > 1 ? dayNumber : undefined
  open.value = false
}

function dayTitle(dayNumber: number): string | undefined {
  const other = takenBy(dayNumber)
  if (other) return t("entity.calendar.seasons.dayTaken", { season: other })
  return isLeapDay(dayNumber) ? t("entity.calendar.months.leapDay") : undefined
}
</script>

<template>
  <UiPopover v-model:open="open">
    <UiPopoverTrigger as-child>
      <UiButton
        :id
        type="button"
        variant="outline"
        class="h-9 w-full justify-between font-normal"
        :class="cn({ [invalidEdge]: invalid })"
        :aria-label="`${t('entity.calendar.seasons.startDay')}: ${label}`"
        data-testid="season-start-day"
      >
        <span class="truncate">{{ label }}</span>
        <PhCaretDown size="14" class="shrink-0 opacity-50" aria-hidden="true" />
      </UiButton>
    </UiPopoverTrigger>
    <UiPopoverContent align="start" side="bottom" class="w-auto p-2">
      <div class="flex gap-2" data-testid="season-start-panel">
        <ul
          class="grid content-start gap-0.5 max-h-60 w-28 overflow-y-auto pr-1"
          :aria-label="t('entity.calendar.seasons.startMonth')"
        >
          <li v-for="(option, index) in months" :key="`${uid}-month-${index}`">
            <button
              type="button"
              class="w-full truncate rounded-sm px-2 py-1 text-left text-sm"
              :class="cn(clickable, focusRing, index === shownMonth ? solidHover : ghostHover)"
              :aria-pressed="index === shownMonth"
              data-testid="season-start-month"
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
          class="grid grid-cols-7 content-start gap-0.5"
          :aria-label="months[shownMonth]?.name"
          role="group"
        >
          <button
            v-for="dayNumber in shownDays"
            :key="`${uid}-day-${dayNumber}`"
            type="button"
            class="size-7 rounded-full text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            :class="
              cn(clickable, focusRing, isSelected(dayNumber) ? solidHover : ghostHover, {
                'leap-day border border-dashed border-muted-foreground/60': isLeapDay(dayNumber)
              })
            "
            :disabled="!!takenBy(dayNumber)"
            :aria-pressed="isSelected(dayNumber)"
            :title="dayTitle(dayNumber)"
            data-testid="season-start-day-option"
            @click="pick(dayNumber)"
          >
            {{ dayNumber }}
          </button>
        </div>
      </div>
    </UiPopoverContent>
  </UiPopover>
</template>
