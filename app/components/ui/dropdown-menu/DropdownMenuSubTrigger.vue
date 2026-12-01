<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { DropdownMenuSubTrigger, type DropdownMenuSubTriggerProps, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { itemBase, itemDisabled, itemHighlight } from "@/lib/interactive"
import { PhCaretLeft, PhCaretRight } from "@phosphor-icons/vue"

const props = defineProps<
  DropdownMenuSubTriggerProps & {
    class?: HTMLAttributes["class"]
    arrowDirection?: "left" | "right"
  }
>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <DropdownMenuSubTrigger
    v-bind="forwardedProps"
    :class="
      cn(
        'px-2 py-1.5',
        itemBase,
        itemHighlight,
        // Stays highlighted while its submenu is open
        'data-[state=open]:bg-primary/70 data-[state=open]:text-primary-foreground',
        itemDisabled,
        props.class
      )
    "
  >
    <template v-if="props.arrowDirection === 'left'">
      <PhCaretLeft class="mr-auto size-4" />

      <span class="inline-block">
        <slot />
      </span>
    </template>
    <template v-else>
      <slot />

      <PhCaretRight class="ml-auto size-4" />
    </template>
  </DropdownMenuSubTrigger>
</template>
