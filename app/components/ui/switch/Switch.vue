<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import {
  SwitchRoot,
  type SwitchRootEmits,
  type SwitchRootProps,
  SwitchThumb,
  useForwardPropsEmits
} from "reka-ui"
import { cn } from "@/lib/utils"
import { checkedFill, clickable, disabledState, focusRing } from "@/lib/interactive"

const props = defineProps<SwitchRootProps & { class?: HTMLAttributes["class"] }>()

const emits = defineEmits<SwitchRootEmits>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <SwitchRoot
    v-bind="forwarded"
    :class="
      cn(
        'peer inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors data-[state=unchecked]:bg-input',
        // The track darkens toward the ink on hover: a kraft track would hide the paper knob
        'data-[state=unchecked]:hover:bg-muted-foreground',
        clickable,
        focusRing,
        disabledState,
        checkedFill,
        props.class
      )
    "
  >
    <SwitchThumb
      :class="
        cn(
          'pointer-events-none block size-5 rounded-full bg-background ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0'
        )
      "
    />
  </SwitchRoot>
</template>
