<script lang="ts" setup>
import { useCalendar } from "@/stores/CalendarStore"
import { breakpointsTailwind, useMounted, useThrottleFn } from "@vueuse/core"
import type { RPGDate } from "@@/models/Date"
import { VisuallyHidden } from "reka-ui"
import { rpgDateToDays, rpgSpanInDays } from "#shared/utils/calendarDate"
import { layoutMonth, monthRows, type MonthLayoutItem } from "~/utils/monthLayout"
import type { MonthEventItem } from "./EventRow.vue"

const { currentDate, decrementViewMonth, incrementViewMonth, resetSkeleton, isDateDuringEvent } =
  useCalendar()
const {
  currentMonthData,
  operationInProgress,
  eventSkeleton,
  currentEvents,
  sortedMonths,
  isDraggingEvent
} = storeToRefs(useCalendar())

/**
 * Days per row. The server cannot know the screen width, so the server render and hydration
 * use the desktop layout, and the real one applies once mounted (no hydration mismatch)
 */
const isMounted = useMounted()
const breakpoints = useBreakpoints(breakpointsTailwind)
const columns = computed(() => {
  if (!isMounted.value || breakpoints.lg.value) return 10
  return breakpoints.md.value ? 7 : 5
})

/** Day the dragged event is over, to draw its drop preview */
const dragOverDay = ref<number | null>(null)
watch(isDraggingEvent, (dragging) => {
  if (!dragging) dragOverDay.value = null
})

const daysInMonth = computed(() => currentMonthData.value?.days ?? 0)
const rows = computed(() => monthRows(daysInMonth.value, columns.value))

/** Each event as the first and last day it covers, relative to the month (1 = first day) */
const layoutItems = computed<MonthLayoutItem<MonthEventItem>[]>(() => {
  const { currentMonth: month, currentYear: year } = currentDate
  const offset = rpgDateToDays({ day: 1, month, year }, sortedMonths.value) - 1

  const items: MonthLayoutItem<MonthEventItem>[] = currentEvents.value.map((event) => {
    const [first, last] = rpgSpanInDays(event.startDate, event.endDate, sortedMonths.value)
    return { item: { event, preview: false }, firstDay: first - offset, lastDay: last - offset }
  })

  const previewDay = dragOverDay.value
  if (
    isDraggingEvent.value &&
    previewDay &&
    !isDateDuringEvent(eventSkeleton.value, { day: previewDay, month, year })
  ) {
    items.push({
      item: { event: eventSkeleton.value, preview: true },
      firstDay: previewDay,
      lastDay: previewDay
    })
  }

  return items
})

const segmentsByRow = computed(() =>
  layoutMonth(layoutItems.value, daysInMonth.value, columns.value)
)

function handleWheel(e: WheelEvent) {
  // Prevent scrolling
  e.preventDefault()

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
    decrementViewMonth()
  },
  100,
  false
)

const moveCalendarRight = useThrottleFn(
  () => {
    incrementViewMonth()
  },
  100,
  false
)

const isDialogOpen = ref<boolean>(false)

/**
 * Opens event creation's popover
 */
function handleDialogOpen(date: RPGDate) {
  // If another operation is in progress, whether it's another create popup or a modal, don't bother opening it
  if (operationInProgress.value) {
    isDialogOpen.value = false
    return
  }

  resetSkeleton()

  isDialogOpen.value = true

  // Set skeleton initial startDate if it's known
  if (date) {
    eventSkeleton.value.startDate = date
  }
}

function toggleDialog() {
  isDialogOpen.value = !isDialogOpen.value
}

/**
 * Prevents the modal from closing if's still loading
 */
function handleClosing() {
  setTimeout(() => resetSkeleton(), 100)
}
</script>

<template>
  <div class="h-full flex flex-col" @wheel="handleWheel">
    <template v-if="currentMonthData">
      <!-- One block per row: the day grid, with the row's events drawn on top of it -->
      <div
        v-for="(days, row) in rows"
        :key="`month-row-${row}-${columns}`"
        class="relative flex-1 min-h-0"
      >
        <div
          class="grid h-full"
          :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
        >
          <CalendarStateMonthlyDayTile
            v-for="day in days"
            :key="`layout-month-grid-${day}`"
            :date="{
              day: day,
              month: currentDate.currentMonth,
              year: currentDate.currentYear
            }"
            @on-open-create-dialog="handleDialogOpen"
            @drag-enter="(date) => (dragOverDay = date.day)"
          />
        </div>

        <CalendarStateMonthlyEventRow
          class="absolute inset-x-0 top-8 md:top-10 bottom-1 md:bottom-2 z-10"
          :days
          :columns
          :month="currentDate.currentMonth"
          :year="currentDate.currentYear"
          :segments="segmentsByRow[row] ?? []"
        />
      </div>

      <UiDialog v-model:open="isDialogOpen">
        <UiDialogContent
          class="max-md:translate-0 max-md:inset-0 max-md:w-full max-md:block"
          :trap-focus="true"
          @escape-key-down="handleClosing"
          @pointer-down-outside.prevent="null"
        >
          <UiDialogTitle class="max-md:mb-8">
            {{ $t("entity.calendar.event.addSingle") }}
          </UiDialogTitle>

          <VisuallyHidden>
            <UiDialogDescription>
              {{ $t("entity.calendar.event.addSingleDescription") }}
            </UiDialogDescription>
          </VisuallyHidden>

          <!-- Lazy: the form pulls in the Tiptap editor, which read-only visitors never need.
               The dialog content only mounts once opened, so the chunk loads on first open. -->
          <LazyCalendarFormCreateEvent @event-created="toggleDialog" />
        </UiDialogContent>
      </UiDialog>
    </template>
  </div>
</template>
