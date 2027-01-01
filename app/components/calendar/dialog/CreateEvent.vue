<script lang="ts" setup>
import { PopoverAnchor } from "reka-ui"

const props = defineProps<{
  anchor: HTMLElement | null
}>()

const isOpen = defineModel<boolean>("open", { required: true })

const { currentRPGDate } = storeToRefs(useCalendar())
const { resetSkeleton } = useCalendar()

/**
 * Prevents the modal from closing if's still loading
 *
 * @param e The closing event (can be keydown or click)
 */
function handleClosing() {
  isOpen.value = false
  resetSkeleton()
}

function handleCloseAutoFocus(event: Event) {
  event.preventDefault()
  props.anchor?.focus()
}

// If the date changes, the popover should close
// Only for months for now (because it's the only view)
watch(currentRPGDate, () => {
  if (!isOpen.value) return
  handleClosing()
})
</script>

<template>
  <UiPopover v-model:open="isOpen">
    <PopoverAnchor :reference="anchor ?? undefined" class="hidden" />

    <UiPopoverContent
      :align="'center'"
      :side="'right'"
      :collision-padding="60"
      :disable-outside-pointer-events="true"
      :trap-focus="true"
      :aria-label="$t('entity.calendar.event.addSingle')"
      class="grid max-h-(--reka-popper-available-height) w-120 max-w-full grid-cols-1 grid-rows-[minmax(0,1fr)] p-0 grain"
      @escape-key-down.prevent="handleClosing"
      @pointer-down-outside.prevent="handleClosing"
      @close-auto-focus="handleCloseAutoFocus"
    >
      <div class="overflow-y-auto p-4 pl-3">
        <CalendarFormCreateEvent @event-created="handleClosing" />
      </div>
    </UiPopoverContent>
  </UiPopover>
</template>
