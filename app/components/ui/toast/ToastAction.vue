<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { ToastAction, type ToastActionProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { clickable, disabledState, focusRing, outlineHover } from "@/lib/interactive"

const props = defineProps<ToastActionProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})
</script>

<template>
  <ToastAction
    v-bind="delegatedProps"
    :class="
      cn(
        // Small outline button
        'inline-flex h-8 shrink-0 items-center justify-center rounded-md bg-transparent px-3 text-sm font-medium transition-colors',
        outlineHover,
        clickable,
        focusRing,
        disabledState,
        // On a red toast, green would clash: stay red
        'group-[.destructive]:border-muted/40 group-[.destructive]:hover:border-destructive/30 group-[.destructive]:hover:bg-destructive group-[.destructive]:hover:text-destructive-foreground group-[.destructive]:focus-visible:ring-destructive',
        props.class
      )
    "
  >
    <slot />
  </ToastAction>
</template>
