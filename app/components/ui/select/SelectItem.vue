<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import {
  SelectItem,
  SelectItemIndicator,
  type SelectItemProps,
  SelectItemText,
  useForwardProps
} from "reka-ui"
import { cn } from "@/lib/utils"
import { itemBase, itemDisabled, itemHighlight } from "@/lib/interactive"
import { PhCheck } from "@phosphor-icons/vue"

const props = defineProps<SelectItemProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <SelectItem
    v-bind="forwardedProps"
    :class="cn('w-full py-1.5 pl-8 pr-2', itemBase, itemHighlight, itemDisabled, props.class)"
  >
    <span class="absolute left-2 flex size-3.5 items-center justify-center">
      <SelectItemIndicator>
        <PhCheck class="size-4" />
      </SelectItemIndicator>
    </span>

    <SelectItemText>
      <slot />
    </SelectItemText>
  </SelectItem>
</template>
