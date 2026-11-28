<script lang="ts" setup>
import type { CalendarMonth } from "@@/models/CalendarMonth"

defineProps<{
  month: CalendarMonth
  /** The month's place in the year (0 = first month), which is what dates use; not its position */
  monthIndex: number
}>()
</script>

<template>
  <div>
    <div class="font-medium">
      {{ month.name }}
    </div>
    <div class="grid grid-cols-7">
      <CalendarStateYearlyDayTile
        v-for="day in month.days"
        :key="day"
        :month-number="monthIndex"
        :day-number="day"
      />
    </div>
  </div>
</template>
