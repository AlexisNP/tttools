<script lang="ts" setup>
import type { CollisionPadding } from "@@/models/Popover"

const { side = "left" } = defineProps<{ side?: PopoverSide }>()

const { isLg } = useScreen()
const collisionPadLg: CollisionPadding = {
  top: 50,
  bottom: 50,
  left: 50,
  right: 50
}
/** On small screens; its sides are also in the popover's max width */
const collisionPad: CollisionPadding = {
  top: 80,
  bottom: 80,
  left: 12.5,
  right: 12.5
}
</script>

<template>
  <!-- No wider than the screen less the collision padding (12.5px a side): wider, it would
  overflow phones, as the padding keeps it from the left edge -->
  <UiPopoverContent
    class="max-w-[calc(100vw-25px)] w-96 grain"
    :align="'center'"
    :align-offset="isLg ? 50 : 25"
    :side-offset="8"
    :side="isLg ? side : 'top'"
    :collision-padding="isLg ? collisionPadLg : collisionPad"
    @focus-outside.prevent
  >
    <slot />
  </UiPopoverContent>
</template>
