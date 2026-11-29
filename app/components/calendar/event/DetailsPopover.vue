<script lang="ts" setup>
import { PopoverAnchor } from "reka-ui"
import { storeToRefs } from "pinia"
import { onKeyStroke } from "@vueuse/core"
import { seriesOf } from "@@/models/CalendarEvent"

/**
 * The calendar's only event details popover. Event buttons don't each carry one: clicking
 * an event moves this one onto it (see `toggleEventDetails` in the calendar store).
 */
const { closeEventDetails, revealDeleteEventModal } = useCalendar()
const { isEventDetailsOpen, detailsEvent, detailsAnchor, lastActiveEvent, isReadOnly } =
  storeToRefs(useCalendar())

// Beside the event when there is room (w-96 + offset + collision padding), else above/below
const DETAILS_ROOM = 384 + 8 + 50
const side = ref<PopoverSide>("left")

// Whether the popover was closed by clicking elsewhere: focus then stays where the click went
let interactedOutside = false

watch(
  [isEventDetailsOpen, detailsAnchor],
  ([open, anchor]) => {
    if (!open) return
    side.value = popoverSideOf(anchor, DETAILS_ROOM)
    interactedOutside = false
  },
  { flush: "sync" }
)

function handleOpenChange(open: boolean) {
  if (!open) closeEventDetails()
}

function handleInteractOutside(event: Event) {
  // On the event button itself: let its click toggle the popover instead of closing then
  // reopening it right away
  if (detailsAnchor.value?.contains(event.target as Node)) {
    event.preventDefault()
    return
  }
  interactedOutside = true
}

function handleCloseAutoFocus(event: Event) {
  event.preventDefault()
  if (!interactedOutside && detailsAnchor.value?.isConnected) detailsAnchor.value.focus()
}

// "Delete" deletes the event whose details are open
onKeyStroke("Delete", () => {
  if (!isEventDetailsOpen.value || !detailsEvent.value || isReadOnly.value) return
  lastActiveEvent.value = structuredClone(toRaw(seriesOf(detailsEvent.value)))
  closeEventDetails()
  revealDeleteEventModal()
})
</script>

<template>
  <UiPopover :open="isEventDetailsOpen" @update:open="handleOpenChange">
    <PopoverAnchor :reference="detailsAnchor ?? undefined" class="hidden" />

    <LazyCalendarEventDetails
      v-if="detailsEvent"
      :event="detailsEvent"
      :side
      @query:close-popover="closeEventDetails"
      @interact-outside="handleInteractOutside"
      @close-auto-focus="handleCloseAutoFocus"
    />
  </UiPopover>
</template>
