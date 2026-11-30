<script lang="ts" setup>
import type { CalendarMonth } from "@@/models/CalendarMonth"

const props = defineProps<{
  month: CalendarMonth
  /** The month's place in the year (0 = first month), which is what dates use; not its position */
  monthIndex: number
  /** Day columns: one per weekday with weeks, else 7 */
  columns: number
}>()

const { currentDate, getWeekday } = useCalendar()
const { weekdays, hasWeeks } = storeToRefs(useCalendar())

/** Blank cells before day 1: its weekday, as each column is a weekday (0 without weeks) */
const offset = computed(
  () => getWeekday({ day: 1, month: props.monthIndex, year: currentDate.currentYear }) ?? 0
)

/** First character of a weekday name (not UTF-16 unit) */
const initial = (name: string) => Array.from(name)[0] ?? ""
</script>

<template>
  <section data-testid="year-month">
    <h2 class="mb-2 px-1 text-sm md:text-base font-semibold truncate">
      {{ month.name }}
    </h2>
    <div
      class="grid gap-y-0.5 text-xs md:text-sm"
      :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
    >
      <template v-if="hasWeeks">
        <abbr
          v-for="(name, index) in weekdays"
          :key="`weekday-${index}`"
          class="pb-1 text-center text-2xs md:text-xs font-semibold text-muted-foreground no-underline"
          :title="name"
        >
          {{ initial(name) }}
        </abbr>
      </template>
      <span v-for="n in offset" :key="`blank-${n}`" class="year-blank" aria-hidden="true" />
      <CalendarStateYearlyDayTile
        v-for="day in month.days"
        :key="day"
        :month-number="monthIndex"
        :day-number="day"
      />
    </div>
  </section>
</template>
