<script lang="ts" setup>
import { PhEyeSlash } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { seriesOf, type CalendarEvent } from "@@/models/CalendarEvent"
import { isPrivateEvent } from "@@/models/Category"

/**
 * An event chip. Its details open in the calendar's shared popover (CalendarEventDetailsPopover),
 * which is moved onto the chip when it is clicked.
 */
const props = defineProps<{
  event: CalendarEvent
}>()

const buttonRef = useTemplateRef<HTMLButtonElement>("buttonRef")

const {
  revealEditEventModal,
  revealDeleteEventModal,
  toggleDetails,
  closeDetails,
  isShowingDetailsOf
} = useCalendar()
const { lastActiveEvent, eventSkeleton, isDraggingEvent } = storeToRefs(useCalendar())

const isOpen = computed(() => isShowingDetailsOf(buttonRef.value))

const isModerated = computed(() => !!props.event.moderation?.hiddenAt)

const titleCharLimit = 50
const eventTitle = computed<string>(() =>
  props.event.title.length <= titleCharLimit
    ? props.event.title
    : `${props.event.title.slice(0, titleCharLimit)}…`
)

function handleClick() {
  if (buttonRef.value) toggleDetails({ kind: "event", event: props.event }, buttonRef.value)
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
  <button
    ref="buttonRef"
    type="button"
    class="event-button text-2xs md:text-xs font-medium h-6 px-1.25 md:px-2 block w-full text-left rounded-sm transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring grain"
    :draggable="event.endDate || event.repeat ? 'false' : 'true'"
    aria-haspopup="dialog"
    :aria-expanded="isOpen"
    :data-state="isOpen ? 'open' : 'closed'"
    :class="
      cn(
        `element-${event.category?.color ?? 'none'}`,
        {
          'is-hidden': isPrivateEvent(event) && !isModerated,
          'is-moderated': isModerated
        },
        {
          'opacity-60': isTileDragging,
          'opacity-100': !isTileDragging
        }
      )
    "
    @click="handleClick"
    @dblclick="handleDoubleClick"
    @keydown.delete="handleDelete"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
  >
    <!-- One line: a multi-day bar has room for the whole title, a single day gets "…" -->
    <div v-if="isModerated" class="flex items-center gap-1">
      <PhEyeSlash size="12" weight="bold" class="shrink-0" aria-hidden="true" />
      <span class="truncate leading-5">{{ eventTitle }}</span>
      <span class="sr-only">{{ $t("moderationNotice.hidden.event") }}</span>
    </div>
    <div v-else class="truncate leading-5">
      {{ eventTitle }}
    </div>
  </button>
</template>
