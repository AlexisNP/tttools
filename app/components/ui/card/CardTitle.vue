<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <h3
    :class="
      cn(
        'font-display text-card-title wrap-anywhere underline-offset-4 decoration-1 group-hover/card:underline',
        props.class
      )
    "
  >
    <slot />
  </h3>
</template>
