<script lang="ts" setup>
import { useCalendar } from "@/stores/CalendarStore"
import { useThrottleFn } from "@vueuse/core"

const { decrementViewYear, incrementViewYear } = useCalendar()
const { sortedMonths: months } = storeToRefs(useCalendar())

function handleWheel(e: WheelEvent) {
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
  <div class="container mx-auto mt-[10vh] mb-auto" @wheel="handleWheel">
    <div class="grid grid-cols-5 gap-x-8 gap-y-16">
      <CalendarStateYearlyMonthTile
        v-for="(month, index) in months"
        :key="month.id"
        :month
        :month-index="index"
      />
    </div>
  </div>
</template>
