<script lang="ts" setup>
import { useCalendar } from "@/stores/CalendarStore"
import { useMounted, useThrottleFn } from "@vueuse/core"
import type { RPGDate } from "@@/models/Date"
import { VisuallyHidden } from "reka-ui"
import { isMonthInWeek, isRegularMonth } from "@@/models/CalendarMonth"
import { rpgDateToDays, rpgSpanInDays } from "#shared/utils/calendar"
import { layoutMonth, monthRows, type MonthLayoutItem } from "~/utils/calendar/monthLayout"
import type { MonthItem } from "./EventRow.vue"
import type { MoonOnDay } from "@/stores/CalendarStore"

const {
  currentDate,
  decrementViewMonth,
  incrementViewMonth,
  resetSkeleton,
  isDateDuringEvent,
  getWeekday,
  getMoonPhases
} = useCalendar()
const {
  currentMonthData,
  currentMonthDays,
  operationInProgress,
  eventSkeleton,
  currentEvents,
  currentCharacterDates,
  frame,
  isDraggingEvent,
  weekdays,
  weekLength,
  hasWeeks,
  currentSeasonStarts,
  moons,
  hasMoons
} = storeToRefs(useCalendar())

/** The season starting on each day of the viewed month, by day */
const seasonStartsByDay = computed(
  () => new Map(currentSeasonStarts.value.map(({ season, day }) => [day, season]))
)

/** The phase of each moon on each day of the viewed month, by day */
const moonPhasesByDay = computed(() => {
  const byDay = new Map<number, MoonOnDay[]>()
  if (!moons.value.length) return byDay

  const { currentMonth: month, currentYear: year } = currentDate
  for (let day = 1; day <= currentMonthDays.value; day++)
    byDay.set(day, getMoonPhases({ day, month, year }))
  return byDay
})

/**
 * Days per row. With weeks, one row is one week on every screen, so a day keeps its weekday's
 * column. Without weeks it depends on the screen width: the server cannot know it, so the
 * server render and hydration use the desktop layout, and the real one applies once mounted
 * (no hydration mismatch)
 */
const isMounted = useMounted()
const { isMd, isLg } = useScreen()
const columns = computed(() => {
  if (hasWeeks.value) return weekLength.value
  if (!isMounted.value || isLg.value) return 10
  return isMd.value ? 7 : 5
})

/** A block of extra days rather than a regular month: a short grid, not stretched to the view */
const isExtraDays = computed(
  () => !!currentMonthData.value && !isRegularMonth(currentMonthData.value)
)

/** Extra days outside the week: no weekdays above them, and no blank cells before them */
const isOutsideWeek = computed(
  () => hasWeeks.value && !!currentMonthData.value && !isMonthInWeek(currentMonthData.value)
)

/**
 * Blank cells before day 1: its weekday, as each column is a weekday (0 without weeks, and
 * for days outside the week)
 */
const offset = computed(
  () => getWeekday({ day: 1, month: currentDate.currentMonth, year: currentDate.currentYear }) ?? 0
)

/** Weekday names shortened for small screens (by characters, not UTF-16 units) */
const shortWeekday = (name: string) => Array.from(name).slice(0, 3).join("")

/** Day the dragged event is over, to draw its drop preview */
const dragOverDay = ref<number | null>(null)
watch(isDraggingEvent, (dragging) => {
  if (!dragging) dragOverDay.value = null
})

// Leap days included
const daysInMonth = computed(() => currentMonthDays.value)
const rows = computed(() => monthRows(daysInMonth.value, columns.value, offset.value))

/** Each event as the first and last day it covers, relative to the month (1 = first day) */
const layoutItems = computed<MonthLayoutItem<MonthItem>[]>(() => {
  const { currentMonth: month, currentYear: year } = currentDate
  const offset = rpgDateToDays({ day: 1, month, year }, frame.value) - 1

  const items: MonthLayoutItem<MonthItem>[] = currentEvents.value.map((event) => {
    const [first, last] = rpgSpanInDays(event.startDate, event.endDate, frame.value)
    return { item: { event, preview: false }, firstDay: first - offset, lastDay: last - offset }
  })

  for (const shown of currentCharacterDates.value) {
    const { day } = shown.date.date
    items.push({ item: shown, firstDay: day, lastDay: day })
  }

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
  layoutMonth(layoutItems.value, daysInMonth.value, columns.value, offset.value)
)

function handleWheel(e: WheelEvent) {
  if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return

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

const root = useTemplateRef<HTMLElement>("root")

const isDialogOpen = ref<boolean>(false)
const isPopoverOpen = ref<boolean>(false)
const createAnchor = shallowRef<HTMLElement | null>(null)

/**
 * Opens event creation's popover
 */
function handleCreateEvent(date: RPGDate, anchor: HTMLElement) {
  // If another operation is in progress, whether it's another create popup or a modal, don't bother opening it
  if (operationInProgress.value) {
    isDialogOpen.value = false
    isPopoverOpen.value = false
    return
  }

  resetSkeleton()
  eventSkeleton.value.startDate = { ...date }

  if (isLg.value) {
    createAnchor.value = anchor
    isPopoverOpen.value = true
  } else {
    isDialogOpen.value = true
  }
}

function toggleDialog() {
  isDialogOpen.value = !isDialogOpen.value
}

/**
 * Prevents the modal from closing if's still loading
 */
function handleClosing() {
  isDialogOpen.value = false
  setTimeout(() => resetSkeleton(), 100)
}
</script>

<template>
  <div ref="root" class="h-full flex flex-col" @wheel="handleWheel">
    <template v-if="currentMonthData">
      <!-- Weekday names above their columns. Short or full by CSS, not JS breakpoints, so the
           server render matches -->
      <div
        v-if="isOutsideWeek"
        class="shrink-0 border-b border-grid-line px-1 py-1 md:py-1.5 text-2xs md:text-xs font-medium text-center text-muted-foreground"
        data-testid="outside-week-header"
      >
        {{ $t("entity.calendar.months.outsideWeek") }}
      </div>
      <div
        v-else-if="hasWeeks"
        class="grid shrink-0 border-b border-grid-line text-2xs md:text-xs font-medium text-center text-muted-foreground"
        :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
        data-testid="weekday-header"
      >
        <abbr
          v-for="(name, index) in weekdays"
          :key="`weekday-${index}`"
          class="block px-1 py-1 md:py-1.5 truncate no-underline"
          :title="name"
        >
          <span class="md:hidden">{{ shortWeekday(name) }}</span>
          <span class="max-md:hidden">{{ name }}</span>
        </abbr>
      </div>

      <!-- One block per row: the day grid, with the row's events drawn on top of it -->
      <div
        v-for="(days, row) in rows"
        :key="`month-row-${row}-${columns}`"
        class="relative"
        :class="isExtraDays ? 'h-28 md:h-36 shrink-0' : 'flex-1 min-h-0'"
      >
        <div
          class="grid h-full"
          :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
          data-testid="month-row"
        >
          <template
            v-for="(day, column) in days"
            :key="`layout-month-grid-${day ?? `blank-${column}`}`"
          >
            <!-- Before day 1: the weekdays of the previous month's last days -->
            <div
              v-if="day === null"
              class="blank-tile border-grid-line bg-background"
              aria-hidden="true"
            />
            <CalendarStateMonthlyDayTile
              v-else
              :date="{
                day: day,
                month: currentDate.currentMonth,
                year: currentDate.currentYear
              }"
              :season-start="seasonStartsByDay.get(day)"
              :moons="moonPhasesByDay.get(day)"
              @create-event="handleCreateEvent"
              @drag-enter="(date) => (dragOverDay = date.day)"
            />
          </template>
        </div>

        <!-- Events start below the day number, and on phones below the moons under it -->
        <CalendarStateMonthlyEventRow
          class="absolute inset-x-0 bottom-1 md:bottom-2 z-10 md:top-10"
          :class="hasMoons ? 'top-11' : 'top-8'"
          :days
          :columns
          :month="currentDate.currentMonth"
          :year="currentDate.currentYear"
          :segments="segmentsByRow[row] ?? []"
        />
      </div>

      <CalendarStateMonthlyMoonTooltip v-if="hasMoons" :root />

      <LazyCalendarDialogCreateEvent
        v-if="createAnchor"
        v-model:open="isPopoverOpen"
        :anchor="createAnchor"
      />

      <UiDialog v-model:open="isDialogOpen">
        <UiDialogContent
          class="max-md:translate-0 max-md:inset-0 max-md:w-full max-md:block max-md:max-h-full max-md:rounded-none"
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

<style lang="scss" scoped>
/* Same borders as the day tiles */
.blank-tile {
  border-right-width: 1px;
  border-bottom-width: 1px;
}
</style>
