<script lang="ts" setup>
import { PopoverAnchor } from "reka-ui"
import type { CalendarCharacter } from "@@/models/Characters"

const {
  open,
  anchor,
  byTouch = false
} = defineProps<{
  open: boolean
  anchor: HTMLElement
  character: CalendarCharacter
  to: string
  byTouch?: boolean
}>()

const emit = defineEmits<{
  close: []
  hover: [isOver: boolean]
  see: []
  "return-focus": []
  "interact-outside": [event: Event]
}>()

let interactedOutside = false
watch(
  () => open,
  (isOpen) => {
    if (isOpen) interactedOutside = false
  }
)

function handleInteractOutside(event: Event) {
  emit("interact-outside", event)
  if (!event.defaultPrevented) interactedOutside = true
}

function handleHover(event: PointerEvent, isOver: boolean) {
  if (event.pointerType !== "touch") emit("hover", isOver)
}

function handleOpenAutoFocus(event: Event) {
  if (!byTouch) event.preventDefault()
}

function handleCloseAutoFocus(event: Event) {
  event.preventDefault()
  if (byTouch && !interactedOutside) emit("return-focus")
}
</script>

<template>
  <UiPopover :open @update:open="(isOpen) => !isOpen && emit('close')">
    <PopoverAnchor :reference="anchor" class="hidden" />
    <UiPopoverContent
      class="max-w-[calc(100vw-25px)] p-3.5"
      align="start"
      :side-offset="6"
      :collision-padding="12.5"
      :aria-label="character.name"
      data-testid="character-mention-popover"
      @open-auto-focus="handleOpenAutoFocus"
      @close-auto-focus="handleCloseAutoFocus"
      @focus-outside.prevent
      @pointer-down-outside="handleInteractOutside"
      @pointerenter="handleHover($event, true)"
      @pointerleave="handleHover($event, false)"
    >
      <CharacterMentionCard :character :to :with-button="byTouch" @see="emit('see')" />
    </UiPopoverContent>
  </UiPopover>
</template>
