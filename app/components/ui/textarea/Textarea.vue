<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { useVModel } from "@vueuse/core"
import { cn } from "@/lib/utils"
import { fieldBase, fieldDisabled, fieldHover, fieldInvalid, focusRing } from "@/lib/interactive"

const props = defineProps<{
  defaultValue?: string
  modelValue?: string
  class?: HTMLAttributes["class"]
}>()

const emits = defineEmits<{
  "update:modelValue": [payload: string]
}>()

const modelValue = useVModel(props, "modelValue", emits, {
  passive: true,
  defaultValue: props.defaultValue
})
</script>

<template>
  <textarea
    v-model="modelValue"
    :class="
      cn(
        'flex min-h-24 w-full resize-y px-3 py-2 placeholder:text-muted-foreground',
        fieldBase,
        fieldHover,
        fieldInvalid,
        focusRing,
        fieldDisabled,
        props.class
      )
    "
  />
</template>
