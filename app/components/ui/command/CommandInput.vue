<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { ComboboxInput, type ComboboxInputProps, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { fieldDisabled } from "@/lib/interactive"
import { PhMagnifyingGlass } from "@phosphor-icons/vue"

defineOptions({
  inheritAttrs: false
})

const props = defineProps<
  ComboboxInputProps & {
    class?: HTMLAttributes["class"]
  }
>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <div class="flex items-center border-b px-3" cmdk-input-wrapper>
    <PhMagnifyingGlass class="mr-2 size-4 shrink-0 opacity-50" />
    <ComboboxInput
      v-bind="{ ...forwardedProps, ...$attrs }"
      auto-focus
      :class="
        cn(
          // No box or ring: it is the auto-focused search bar at the top of a popover
          'flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-hidden placeholder:text-muted-foreground',
          fieldDisabled,
          props.class
        )
      "
    />
  </div>
</template>
