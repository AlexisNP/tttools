<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { useVModel } from "@vueuse/core"
import { cn } from "@/lib/utils"
import { fieldBase, fieldDisabled, fieldHover, fieldInvalid, focusRing } from "@/lib/interactive"

const props = defineProps<{
  defaultValue?: string | number
  modelValue?: string | number
  class?: HTMLAttributes["class"]
}>()

const emits = defineEmits<{
  "update:modelValue": [payload: string | number]
}>()

const modelValue = useVModel(props, "modelValue", emits, {
  passive: true,
  defaultValue: props.defaultValue
})
</script>

<template>
  <input
    v-model="modelValue"
    :class="
      cn(
        'flex h-10 w-full px-3 py-2 file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground',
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
