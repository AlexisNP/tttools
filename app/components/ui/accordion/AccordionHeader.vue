<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { AccordionHeader, type AccordionHeaderProps, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"

/**
 * The always visible row of an item: its trigger and, beside it, any other controls (unlike
 * a whole-row trigger, the header can hold inputs and buttons)
 */
const props = defineProps<AccordionHeaderProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <AccordionHeader
    v-bind="forwardedProps"
    :class="cn('flex items-center gap-2 font-normal text-base', props.class)"
  >
    <slot />
  </AccordionHeader>
</template>
