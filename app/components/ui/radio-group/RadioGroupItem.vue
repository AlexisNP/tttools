<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import type { RadioGroupItemProps } from "reka-ui"
import { RadioGroupIndicator, RadioGroupItem, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { clickable, disabledState, focusRing, uncheckedHover } from "@/lib/interactive"

const props = defineProps<RadioGroupItemProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwarded = useForwardProps(delegatedProps)
</script>

<template>
  <RadioGroupItem
    v-bind="forwarded"
    :class="
      cn(
        'peer size-4 shrink-0 rounded-full border border-foreground transition-colors',
        clickable,
        focusRing,
        disabledState,
        uncheckedHover,
        props.class
      )
    "
  >
    <RadioGroupIndicator class="flex h-full w-full items-center justify-center">
      <span class="size-2 rounded-full bg-foreground" />
    </RadioGroupIndicator>
  </RadioGroupItem>
</template>
