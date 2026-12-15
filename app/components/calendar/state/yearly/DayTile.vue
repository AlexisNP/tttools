<script lang="ts" setup>
import type { RPGDate } from "@@/models/Date"
import { storeToRefs } from "pinia"
import { computed, type ComputedRef } from "vue"
import { cn } from "~/lib/utils"

const { currentDate, selectDate, areDatesIdentical, hasEventOn, getFormattedDateTitle } =
  useCalendar()
const { selectedDate, sortedMonths, defaultDate } = storeToRefs(useCalendar())

const props = defineProps<{
  monthNumber: number
  dayNumber: number
}>()

const tileDate: ComputedRef<RPGDate> = computed(() => {
  return {
    day: props.dayNumber,
    month: props.monthNumber,
    year: currentDate.currentYear
  }
})

const isDefaultDate = computed<boolean>(() => {
  return areDatesIdentical(tileDate.value, defaultDate.value)
})

const isSelectedDate = computed<boolean>(() => {
  return areDatesIdentical(tileDate.value, selectedDate.value)
})

const hasAtLeastOneEvent = computed<boolean>(() => hasEventOn(tileDate.value))

const dateName = computed(() => getFormattedDateTitle(tileDate.value, true))

/** A day past the month's usual length: it only exists in the years a leap rule adds it */
const isLeapDay = computed(
  () => props.dayNumber > (sortedMonths.value[props.monthNumber]?.days ?? Infinity)
)
</script>

<template>
  <button
    class="relative grid place-items-center justify-self-center w-full max-w-9 aspect-square rounded-full border-2 tabular-nums transition-colors after:content-[''] after:absolute after:bottom-0.5 after:left-1/2 after:-translate-x-1/2 after:size-1 after:rounded-full after:transition-colors cursor-pointer"
    :class="
      cn({
        'text-foreground/75 hover:border-primary hover:text-foreground':
          !isDefaultDate && !isSelectedDate,
        'font-semibold text-foreground bg-secondary hover:border-primary/70':
          isDefaultDate && !isSelectedDate,
        'font-semibold text-primary-foreground bg-primary hover:border-primary/70': isSelectedDate,
        'after:bg-primary': hasAtLeastOneEvent,
        'after:bg-primary-foreground': hasAtLeastOneEvent && isSelectedDate,
        'border-transparent': !isLeapDay,
        'leap-day border-dashed border-muted-foreground/60': isLeapDay
      })
    "
    :title="isLeapDay ? $t('entity.calendar.months.leapDay') : undefined"
    :aria-pressed="isSelectedDate"
    :aria-current="isDefaultDate ? 'date' : undefined"
    @click="selectDate(tileDate)"
  >
    <span aria-hidden="true">{{ dayNumber }}</span>
    <span class="sr-only">{{ dateName }}</span>
    <span v-if="isLeapDay" class="sr-only">({{ $t("entity.calendar.months.leapDay") }})</span>
  </button>
</template>
