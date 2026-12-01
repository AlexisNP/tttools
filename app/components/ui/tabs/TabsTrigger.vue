<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { TabsTrigger, type TabsTriggerProps, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { activeFill, clickable, disabledState, focusRing, ghostHover } from "@/lib/interactive"

const props = defineProps<TabsTriggerProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <TabsTrigger
    v-bind="forwardedProps"
    :class="
      cn(
        // Inactive: ghost button. Active: solid button.
        'inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-colors data-[state=active]:shadow-xs',
        clickable,
        focusRing,
        disabledState,
        ghostHover,
        activeFill,
        props.class
      )
    "
  >
    <slot />
  </TabsTrigger>
</template>
