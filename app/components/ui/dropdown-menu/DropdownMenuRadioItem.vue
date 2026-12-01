<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import {
  DropdownMenuItemIndicator,
  DropdownMenuRadioItem,
  type DropdownMenuRadioItemEmits,
  type DropdownMenuRadioItemProps,
  useForwardPropsEmits
} from "reka-ui"
import { cn } from "@/lib/utils"
import { itemBase, itemDisabled, itemHighlight } from "@/lib/interactive"
import { PhCircle } from "@phosphor-icons/vue"

const props = defineProps<DropdownMenuRadioItemProps & { class?: HTMLAttributes["class"] }>()

const emits = defineEmits<DropdownMenuRadioItemEmits>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <DropdownMenuRadioItem
    v-bind="forwarded"
    :class="cn('py-1.5 pl-8 pr-2', itemBase, itemHighlight, itemDisabled, props.class)"
  >
    <span class="absolute left-2 flex size-3.5 items-center justify-center">
      <DropdownMenuItemIndicator>
        <PhCircle class="size-2 text-current" />
      </DropdownMenuItemIndicator>
    </span>
    <slot />
  </DropdownMenuRadioItem>
</template>
