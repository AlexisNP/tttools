<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { underlineField, underlineFocus, underlineInvalid } from "@/lib/interactive"

/**
 * The underlined field at the top of a form: the name of a calendar or a world, the title of
 * an event (`size="title"`, in the display face), or a secondary line such as an event's place
 * (`size="line"`). Every other attribute (`id`, `required`, `pattern`, `data-testid`…) goes to
 * the input, which is the root, so a template ref reaches it.
 */
const { size = "title", class: className = undefined } = defineProps<{
  size?: "title" | "line"
  class?: HTMLAttributes["class"]
}>()

const model = defineModel<string | null>()
</script>

<template>
  <input
    v-model="model"
    type="text"
    :class="
      cn(
        underlineField,
        underlineFocus,
        underlineInvalid,
        size === 'title' ? 'py-1 font-display text-section' : 'py-1.5 text-sm',
        className
      )
    "
  />
</template>
