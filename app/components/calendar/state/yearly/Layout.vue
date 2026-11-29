<script lang="ts" setup>
import { useCalendar } from "@/stores/CalendarStore"
import { useThrottleFn } from "@vueuse/core"

const { decrementViewYear, incrementViewYear } = useCalendar()
const { sortedMonths: months, hasWeeks, weekLength } = storeToRefs(useCalendar())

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
      <CalendarStateYearlyMonthTile
        v-for="(month, index) in months"
        :key="month.id"
        :month
        :month-index="index"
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
