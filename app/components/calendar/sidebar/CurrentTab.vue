<script lang="ts" setup>
import { PhCalendarCheck } from "@phosphor-icons/vue"

/**
 * The sidebar's current date tab: the calendar's today, and the way back to it (the menu's old
 * Today button). Today is only read here: it is changed in the calendar's settings.
 */
const { jumpToDefaultDate, areDatesIdentical } = useCalendar()
const { defaultDate, currentRPGDate, selectedDate, sidebarDate } = storeToRefs(useCalendar())
const { closeSidebar } = useUiStore()

/** In the sheet, the jump closes it: the calendar is what to see next */
function jump() {
  jumpToDefaultDate()
  closeSidebar()
}

/** Nothing to do when today's month is viewed, today selected and in the sidebar already */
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
    <CalendarSidebarDateSummary :date="defaultDate" />

    <UiButton
      class="w-full gap-1.5"
      :disabled="isAtToday"
      data-testid="calendar-sidebar-jump-current"
      @click="jump"
    >
      <PhCalendarCheck size="18" aria-hidden="true" />
      {{ $t("entity.calendar.sidebar.jumpToCurrent") }}
    </UiButton>
  </div>
</template>
