<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { seriesOf, type CalendarEvent } from "@@/models/CalendarEvent"

/**
 * An event chip. Its details open in the calendar's shared popover (CalendarEventDetailsPopover),
 * which is moved onto the chip when it is clicked.
 */
const props = defineProps<{
  event: CalendarEvent
}>()

const tile = useTemplateRef<ComponentPublicInstance>("tile")
const button = computed<HTMLButtonElement | null>(() => tile.value?.$el ?? null)

const {
  revealEditEventModal,
  revealDeleteEventModal,
  toggleDetails,
  closeDetails,
  isShowingDetailsOf
} = useCalendar()
const { lastActiveEvent, eventSkeleton, isDraggingEvent } = storeToRefs(useCalendar())

const isOpen = computed(() => isShowingDetailsOf(button.value))

function handleClick() {
  if (button.value) toggleDetails({ kind: "event", event: props.event }, button.value)
}

function handleDoubleClick() {
  closeDetails()
  lastActiveEvent.value = structuredClone(toRaw(seriesOf(props.event)))
  revealEditEventModal()
}

function handleDelete() {
  closeDetails()
  lastActiveEvent.value = structuredClone(toRaw(seriesOf(props.event)))
  revealDeleteEventModal()
}

// Draggable logic
const isTileDragging = shallowRef(false)

function handleDragStart() {
  isTileDragging.value = true
  isDraggingEvent.value = true
  eventSkeleton.value = structuredClone(toRaw(seriesOf(props.event)))
  closeDetails()
}
function handleDragEnd() {
  isTileDragging.value = false
  isDraggingEvent.value = false
}
</script>

<template>
  <CalendarEventTile
    ref="tile"
    as="button"
    type="button"
    :event
    class="transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
    :draggable="event.endDate || event.repeat ? 'false' : 'true'"
    aria-haspopup="dialog"
    :aria-expanded="isOpen"
    :data-state="isOpen ? 'open' : 'closed'"
    :class="isTileDragging ? 'opacity-60' : 'opacity-100'"
    @click="handleClick"
    @dblclick="handleDoubleClick"
    @keydown.delete="handleDelete"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
  />
</template>
