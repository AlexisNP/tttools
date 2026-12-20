<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import {
  TagsInputRoot,
  type TagsInputRootEmits,
  type TagsInputRootProps,
  useForwardPropsEmits
} from "reka-ui"
import { cn } from "@/lib/utils"
import { fieldBase, fieldFocusWithin } from "@/lib/interactive"

const props = defineProps<TagsInputRootProps & { class?: HTMLAttributes["class"] }>()
const emits = defineEmits<TagsInputRootEmits>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <TagsInputRoot
    v-bind="forwarded"
    :class="
      cn(
        'flex flex-wrap gap-2 items-center px-3 py-2',
        fieldBase,
        // The root is a div, so `enabled:` from fieldHover never matches here
        'hover:border-foreground',
        fieldFocusWithin,
        props.class
      )
    "
  >
    <slot />
  </TagsInputRoot>
</template>
