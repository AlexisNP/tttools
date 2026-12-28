<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import type { CheckboxRootEmits, CheckboxRootProps } from "reka-ui"
import { CheckboxIndicator, CheckboxRoot, useForwardPropsEmits } from "reka-ui"
import { cn } from "@/lib/utils"
import {
  checkedFill,
  clickable,
  disabledState,
  focusRing,
  halfCheckedFill,
  uncheckedHover
} from "@/lib/interactive"
import { PhCheck, PhMinus } from "@phosphor-icons/vue"

const props = defineProps<CheckboxRootProps & { class?: HTMLAttributes["class"] }>()
const emits = defineEmits<CheckboxRootEmits>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <CheckboxRoot
    v-slot="{ state }"
    v-bind="forwarded"
    :class="
      cn(
        'peer size-4 shrink-0 rounded-sm border border-foreground transition-colors',
        clickable,
        focusRing,
        disabledState,
        uncheckedHover,
        checkedFill,
        halfCheckedFill,
        props.class
      )
    "
  >
    <CheckboxIndicator class="flex h-full w-full items-center justify-center text-current">
      <slot>
        <PhMinus v-if="state === 'indeterminate'" size="10" weight="bold" />
        <PhCheck v-else size="10" />
      </slot>
    </CheckboxIndicator>
  </CheckboxRoot>
</template>
