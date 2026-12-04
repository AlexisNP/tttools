<script lang="ts" setup>
import { useCalendar } from "@/stores/CalendarStore"
import { useThrottleFn } from "@vueuse/core"

const {
  currentDate,
  decrementViewYear,
  incrementViewYear,
  getVisibleMonths,
  isLeapYear,
  isShortYear,
  getYearDays
} = useCalendar()
const { hasWeeks, weekLength } = storeToRefs(useCalendar())

/** The months that have days this year (blocks of leap-only extra days are missing the others) */
const months = computed(() => getVisibleMonths(currentDate.currentYear))
const isLeap = computed(() => isLeapYear(currentDate.currentYear))
/** Cut short by an era ending it early: said instead of a leap year, the length being the news */
const isShort = computed(() => isShortYear(currentDate.currentYear))

/** Day columns of each month: one per weekday with weeks, else 7 */
const columns = computed(() => (hasWeeks.value ? weekLength.value : 7))

function handleWheel(e: WheelEvent) {
  // When the months do not fit on screen, the wheel scrolls through them instead
  const scroller = e.currentTarget as HTMLElement
  if (scroller.scrollHeight > scroller.clientHeight) return

  const isMovingUp = e.deltaY < 0
  if (isMovingUp) {
    moveCalendarLeft()
  } else {
    moveCalendarRight()
  }
}

// trailing: false keeps the VueUse ≤13 behaviour: one move per 100 ms window
const moveCalendarLeft = useThrottleFn(
  () => {
    decrementViewYear()
  },
  100,
  false
)

const moveCalendarRight = useThrottleFn(
  () => {
    incrementViewYear()
  },
  100,
  false
)
</script>

<template>
  <div class="h-full min-h-0 overflow-y-auto" @wheel="handleWheel">
    <!-- As many months per row as fit, each at least --cell wide per day column. CSS only, so
         the server render matches every screen -->
    <div
      class="year-grid mx-auto max-w-7xl grid gap-x-4 gap-y-8 px-4 py-6 md:gap-x-8 md:gap-y-10 md:px-8 md:py-8"
      :style="{ '--columns': columns }"
    >
      <p
        v-if="isShort"
        class="col-span-full -mb-4 md:-mb-6 px-1 text-xs md:text-sm text-muted-foreground"
        data-testid="short-year"
      >
        {{ $t("entity.calendar.years.shortYear", { days: getYearDays(currentDate.currentYear) }) }}
      </p>
      <p
        v-else-if="isLeap"
        class="col-span-full -mb-4 md:-mb-6 px-1 text-xs md:text-sm text-muted-foreground"
        data-testid="leap-year"
      >
        {{ $t("entity.calendar.years.leapYear", { days: getYearDays(currentDate.currentYear) }) }}
      </p>
      <CalendarStateYearlyMonthTile
        v-for="{ month, index, days } in months"
        :key="month.id ?? index"
        :month
        :month-index="index"
        :days
        :columns
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.year-grid {
  --cell: 1.5rem;
  grid-template-columns: repeat(auto-fill, minmax(calc(var(--columns) * var(--cell)), 1fr));

  @media (width >= 48rem) {
    --cell: 1.75rem;
  }
}
</style>
