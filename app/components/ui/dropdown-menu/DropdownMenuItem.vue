<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { DropdownMenuItem, type DropdownMenuItemProps, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { itemBase, itemDisabled, itemHighlight } from "@/lib/interactive"

const props = defineProps<
  DropdownMenuItemProps & { class?: HTMLAttributes["class"]; inset?: boolean }
>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <DropdownMenuItem
    v-bind="forwardedProps"
    :class="cn('px-2 py-1.5', itemBase, itemHighlight, itemDisabled, inset && 'pl-8', props.class)"
  >
    <slot />
  </DropdownMenuItem>
</template>
