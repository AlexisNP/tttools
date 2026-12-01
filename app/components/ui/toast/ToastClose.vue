<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { ToastClose, type ToastCloseProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { clickable, focusRing, ghostHover } from "@/lib/interactive"
import { PhX } from "@phosphor-icons/vue"

const props = defineProps<
  ToastCloseProps & {
    class?: HTMLAttributes["class"]
  }
>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})
</script>

<template>
  <ToastClose
    v-bind="delegatedProps"
    :class="
      cn(
        // Small ghost icon button, shown when hovering the toast
        'absolute right-2 top-2 rounded-md p-1 text-foreground/50 opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100',
        clickable,
        focusRing,
        ghostHover,
        // On a red toast, green would clash: keep the light text colours instead
        'group-[.destructive]:text-red-300 group-[.destructive]:hover:bg-transparent group-[.destructive]:hover:text-red-50 group-[.destructive]:focus-visible:ring-red-400 group-[.destructive]:focus-visible:ring-offset-red-600',
        props.class
      )
    "
  >
    <PhX class="size-4" />
  </ToastClose>
</template>
