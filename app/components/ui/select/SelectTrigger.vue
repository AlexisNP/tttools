<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { SelectIcon, SelectTrigger, type SelectTriggerProps, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { clickable, disabledState, focusRing, outlineHover } from "@/lib/interactive"
import { PhCaretDown } from "@phosphor-icons/vue"

const props = defineProps<SelectTriggerProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <SelectTrigger
    v-bind="forwardedProps"
    :class="
      cn(
        // A select trigger is a button: it looks and behaves like the outline button
        'flex gap-1 h-10 w-full items-center justify-between rounded-md bg-background px-3 py-2 text-sm transition-colors',
        outlineHover,
        clickable,
        focusRing,
        disabledState,
        props.class
      )
    "
  >
    <slot />

    <SelectIcon as-child>
      <PhCaretDown class="size-4 opacity-50" />
    </SelectIcon>
  </SelectTrigger>
</template>
