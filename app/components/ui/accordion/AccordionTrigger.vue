<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { AccordionTrigger, type AccordionTriggerProps, useForwardProps } from "reka-ui"
import { PhCaretRight } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { clickable, disabledState, focusRing, outlineHover } from "@/lib/interactive"

/**
 * Opens and closes an item: a small outline icon button whose caret turns down when open.
 * The slot is its accessible name (e.g. a visually hidden label).
 */
const props = defineProps<AccordionTriggerProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <AccordionTrigger
    v-bind="forwardedProps"
    :class="
      cn(
        'group inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors',
        outlineHover,
        clickable,
        focusRing,
        disabledState,
        props.class
      )
    "
  >
    <PhCaretRight
      size="16"
      weight="bold"
      class="shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-90"
      aria-hidden="true"
    />
    <slot />
  </AccordionTrigger>
</template>
