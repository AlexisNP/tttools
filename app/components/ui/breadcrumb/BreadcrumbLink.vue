<script lang="ts" setup>
import type { PrimitiveProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { focusRing } from "@/lib/interactive"
import { Primitive } from "reka-ui"

const props = withDefaults(defineProps<PrimitiveProps & { class?: HTMLAttributes["class"] }>(), {
  as: "a"
})
</script>

<template>
  <Primitive
    :as="as"
    :as-child="asChild"
    :class="
      cn(
        'transition-colors rounded-[1px] hover:text-primary-strong focus-visible:text-primary-strong underline-offset-4 hover:underline focus-visible:underline',
        focusRing,
        props.class
      )
    "
  >
    <slot />
  </Primitive>
</template>
