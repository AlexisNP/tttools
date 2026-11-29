<script lang="ts" setup>
import { isCharacter, type Character } from "@@/models/Characters"
import type { RPGDate, RPGDateOrder } from "@@/models/Date"
import { useCalendar } from "@/stores/CalendarStore"
import { computed } from "vue"
import { isCalendarEvent, type CalendarEvent } from "@@/models/CalendarEvent"
import type { SearchMode } from "../../SearchMode"

import CharacterCallout from "./CharacterCallout.vue"
import EventCallout from "./EventCallout.vue"

const props = defineProps<{
  results: (Character | CalendarEvent)[]
  currentEntity: SearchMode
  order: RPGDateOrder
  startAt: number
  endAt: number
  limit?: number
}>()

const emit = defineEmits(["jumpedToDate"])

const { jumpToDate, compareDates, nearestOccurrence } = useCalendar()

function handleJumpToDate(date?: RPGDate) {
  if (!date) return

  jumpToDate(date)
  emit("jumpedToDate")
}

// Date each result is sorted by: an event's shown occurrence (the next one for a repeated
// event), a character's birth. Worked out once per result, not on every comparison.
function sortDate(result: Character | CalendarEvent): RPGDate | null {
  if (isCalendarEvent(result)) return nearestOccurrence(result).startDate
  if (isCharacter(result) && result.birth) return result.birth
  return null
}

// Initial sorting of the results; undated ones go last
const sortedResults = computed(() =>
  props.results
    .map((result) => ({ result, date: sortDate(result) }))
    .sort((a, b) => {
      if (!a.date) return 1
      if (!b.date) return -1
      return compareDates(a.date, b.date, props.order)
    })
    .map(({ result }) => result)
)

// Page the sorted results
const pagedResults = computed(() => sortedResults.value.slice(props.startAt, props.endAt))
</script>

<template>
  <ul class="grid gap-3 md:gap-4 pl-4 pr-6 md:pl-8 md:pr-12">
    <li
      v-for="r in pagedResults"
      :key="isCalendarEvent(r) ? `event-${r.id ?? r.title}` : `character-${r.name}`"
    >
      <EventCallout v-if="isCalendarEvent(r)" :event="r" @query:date-jump="handleJumpToDate" />

      <CharacterCallout
        v-else-if="isCharacter(r)"
        :character="r"
        @query:date-jump="handleJumpToDate"
      />
    </li>
  </ul>
</template>
