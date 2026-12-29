<script lang="ts" setup>
import type { CalendarEvent, CalendarEventOccurrence } from "@@/models/CalendarEvent"
import type { RPGDate } from "@@/models/Date"
import { useElementSize } from "@vueuse/core"
import { storeToRefs } from "pinia"
import { computed, ref } from "vue"

import CalendarEventButton from "../../event/Event.vue"
import type { ShownCharacterDate } from "@/stores/CalendarStore"
import { rowOverflow, type MonthCell, type MonthSegment } from "~/utils/calendar/monthLayout"

export interface MonthEventItem {
  /** An occurrence, or the event being dragged */
  event: CalendarEvent & Partial<Pick<CalendarEventOccurrence, "occurrence">>
  /** Drop preview of the event being dragged */
  preview: boolean
}

export type MonthItem = MonthEventItem | ShownCharacterDate

/**
 * Event layer of one month row, drawn over the row's day cells: one bar per segment,
 * spanning its days, stacked in lanes. Lanes that do not fit become "+N more" buttons.
 */
const props = defineProps<{
  /** Day numbers of the row's columns, null for blank cells before day 1 */
  days: MonthCell[]
  columns: number
  month: number
  year: number
  segments: MonthSegment<MonthItem>[]
}>()

const { getFormattedDateTitle, isDateDuringEvent } = useCalendar()
const { currentEvents, currentCharacterDates, isDraggingEvent, hasWeeks } =
  storeToRefs(useCalendar())

// Weeks keep their length on phones, up to 14 narrow columns: tighter padding there
const cellPadding = computed(() => (hasWeeks.value ? "px-0.5 md:px-2" : "px-1 md:px-2"))
const { isLg } = useScreen()

// Lane geometry: must match the grid below (auto-rows 1.5rem, gap-y 0.25rem)
const LANE_HEIGHT = 24
const LANE_GAP = 4

const layer = ref<HTMLElement>()
const { height } = useElementSize(layer)
// Not measured yet (server render, hydration): show every lane, the layer clips the overflow
const lanesThatFit = computed(() =>
  height.value > 0 ? Math.floor((height.value + LANE_GAP) / (LANE_HEIGHT + LANE_GAP)) : Infinity
)

const overflow = computed(() => rowOverflow(props.segments, props.columns, lanesThatFit.value))
const visibleSegments = computed(() =>
  props.segments.filter((segment) => segment.lane < overflow.value.visibleLanes)
)

/** One bar per occurrence and row; the drop preview has no id */
const segmentKey = ({ item, column }: MonthSegment<MonthItem>) => {
  if ("character" in item) return characterKey(item)
  return item.preview ? "preview" : `${item.event.id}-${item.event.occurrence ?? 0}-${column}`
}

const characterKey = ({ character, date }: ShownCharacterDate) =>
  `character-${character.id}-${date.kind}`

/** Date of a column holding a day (segments and "+N more" never sit on blank cells) */
const dateOf = (column: number): RPGDate => ({
  day: props.days[column]!,
  month: props.month,
  year: props.year
})

// "+N more" list: beside the day when there is room (w-80 + offset + collision padding)
const MORE_ROOM = 320 + 4 + 50
const moreSide = ref<PopoverSide>("left")

function keepWithDetails(event: Event) {
  if ((event.target as Element).closest("[data-event-details]")) event.preventDefault()
}

/** Every event happening on a day of the row, for its "+N more" list */
const eventsOn = (column: number) =>
  currentEvents.value.filter((event) => isDateDuringEvent(event, dateOf(column)))

const characterDatesOn = (column: number) =>
  currentCharacterDates.value.filter(({ date }) => date.date.day === props.days[column])
</script>

<template>
  <div
    ref="layer"
    class="grid auto-rows-[1.5rem] gap-y-1 content-start overflow-hidden pointer-events-none"
    :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
  >
    <div
      v-for="segment in visibleSegments"
      :key="segmentKey(segment)"
      class="min-w-0"
      :class="[
        cellPadding,
        {
          'pointer-events-auto': !isDraggingEvent,
          'opacity-60': 'preview' in segment.item && segment.item.preview
        }
      ]"
      :style="{
        gridColumn: `${segment.column + 1} / span ${segment.span}`,
        gridRow: segment.lane + 1
      }"
    >
      <CalendarEventCharacter
        v-if="'character' in segment.item"
        :character="segment.item.character"
        :date="segment.item.date"
      />
      <CalendarEventButton v-else :event="segment.item.event" />
    </div>

    <template v-for="(hidden, column) in overflow.hiddenPerColumn" :key="`more-${column}`">
      <div
        v-if="hidden > 0"
        class="min-w-0"
        :class="[cellPadding, { 'pointer-events-auto': !isDraggingEvent }]"
        :style="{ gridColumn: column + 1, gridRow: overflow.visibleLanes + 1 }"
      >
        <UiPopover>
          <UiPopoverTrigger as-child>
            <button
              class="text-2xs md:text-xs h-full px-1.25 md:px-2 block w-full text-left font-bold rounded-sm truncate cursor-pointer transition-colors hover:text-foreground hover:bg-foreground/10"
              @click="moreSide = popoverSideOf($event.currentTarget as Element, MORE_ROOM)"
            >
              <template v-if="hidden === 1">
                {{ $t("entity.calendar.event.oneOtherEvent") }}
              </template>
              <template v-else>
                {{ $t("entity.calendar.event.multipleOtherEvents", { count: hidden }) }}
              </template>
            </button>
          </UiPopoverTrigger>
          <UiPopoverContent
            class="w-80"
            :align="'center'"
            :align-offset="isLg ? 50 : 25"
            :collision-padding="isLg ? 50 : 25"
            :side="isLg ? moreSide : 'bottom'"
            @focus-outside="keepWithDetails"
          >
            <div class="text-center mb-2">
              <span class="text-lg font-semibold rounded-full">
                {{ getFormattedDateTitle(dateOf(column), true) }}
              </span>
            </div>
            <ul class="grid auto-rows-min gap-1">
              <li v-for="event in eventsOn(column)" :key="event.id" class="grid">
                <CalendarEventButton :event />
              </li>
              <li v-for="shown in characterDatesOn(column)" :key="characterKey(shown)" class="grid">
                <CalendarEventCharacter :character="shown.character" :date="shown.date" />
              </li>
            </ul>
          </UiPopoverContent>
        </UiPopover>
      </div>
    </template>
  </div>
</template>
