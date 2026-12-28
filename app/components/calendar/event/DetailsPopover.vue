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
const {
  isEventDetailsOpen,
  detailsEvent,
  detailsCharacter,
  detailsAnchor,
  lastActiveEvent,
  isReadOnly
} = storeToRefs(useCalendar())
const { isSidebarOpened } = storeToRefs(useUiStore())

// Beside the event when there is room (w-96 + offset + collision padding), else above/below
const DETAILS_ROOM = 384 + 8 + 50
const agesTabWidth = useAgesTabWidth()
const side = ref<PopoverSide>("left")

/**
 * The anchor as the popover sees it: the event button's box while it is on the page, then the
 * last box it had. When the button goes (another month shown, the "N others" list closed), the
 * popover stays where it was while it closes, instead of jumping to the corner of the page.
 */
const reference = computed(() => {
  const anchor = detailsAnchor.value
  if (!anchor) return undefined

  let lastRect: DOMRect | null = null
  return {
    // Scroll and resize tracking follow the button's ancestors
    contextElement: anchor,
    getBoundingClientRect(): DOMRect {
      const rect = anchor.getBoundingClientRect()
      // A button off the page (or hidden) measures as an empty box at 0, 0
      const isGone = !anchor.isConnected || (rect.width === 0 && rect.height === 0)
      if (!isGone || !lastRect) lastRect = rect
      return lastRect
    }
  }
})

// Whether the popover was closed by clicking elsewhere: focus then stays where the click went
let interactedOutside = false

watch(
  [isEventDetailsOpen, detailsAnchor, agesTabWidth],
  ([open, anchor]) => {
    if (!open) return
    side.value = popoverSideOf(anchor, DETAILS_ROOM, "left", Math.max(0, agesTabWidth.value - 50))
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
  const target = event.target as Element
  if (detailsAnchor.value?.contains(target) || target.closest("[data-keeps-event-details]")) {
    event.preventDefault()
    return
  }
  interactedOutside = true
}

function handleCloseAutoFocus(event: Event) {
  event.preventDefault()
  if (isSidebarOpened.value) return
  if (!interactedOutside && detailsAnchor.value?.isConnected) detailsAnchor.value.focus()
}

// "Delete" deletes the event whose details are open
onKeyStroke("Delete", ({ target }) => {
  if (target instanceof HTMLInputElement) return
  if (!isEventDetailsOpen.value || !detailsEvent.value || isReadOnly.value) return
  lastActiveEvent.value = structuredClone(toRaw(seriesOf(detailsEvent.value)))
  closeEventDetails()
  revealDeleteEventModal()
})
</script>

<template>
  <UiPopover :open="isEventDetailsOpen" @update:open="handleOpenChange">
    <PopoverAnchor :reference class="hidden" />

    <LazyCalendarEventCharacterDetails
      v-if="detailsCharacter"
      :character="detailsCharacter.character"
      :date="detailsCharacter.date"
      :side
      @query:close-popover="closeEventDetails"
      @interact-outside="handleInteractOutside"
      @close-auto-focus="handleCloseAutoFocus"
    />
    <LazyCalendarEventDetails
      v-else-if="detailsEvent"
      :event="detailsEvent"
      :side
      @query:close-popover="closeEventDetails"
      @interact-outside="handleInteractOutside"
      @close-auto-focus="handleCloseAutoFocus"
    />
  </UiPopover>
</template>
