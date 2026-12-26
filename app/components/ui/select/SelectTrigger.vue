<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { SelectIcon, SelectTrigger, type SelectTriggerProps, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import {
  clickable,
  fieldBase,
  fieldDisabled,
  fieldHover,
  fieldInvalid,
  focusRing
} from "@/lib/interactive"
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
        // A select is a field: it looks like the text inputs next to it
        'flex gap-1 h-10 w-full items-center justify-between px-3 py-2',
        fieldBase,
        fieldHover,
        fieldInvalid,
        clickable,
        focusRing,
        fieldDisabled,
        props.class
      )
    "
  >
    <slot />

    <SelectIcon as-child>
      <PhCaretDown class="size-4 shrink-0 opacity-50" />
    </SelectIcon>
  </SelectTrigger>
</template>
