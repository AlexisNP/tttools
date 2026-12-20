<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { TabsList, type TabsListProps } from "reka-ui"
import { cn } from "@/lib/utils"

const props = defineProps<TabsListProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})
</script>

<template>
  <TabsList
    v-bind="delegatedProps"
    :class="
      cn(
        'inline-flex h-10 items-center justify-center gap-0.5 rounded-md border border-foreground p-0.5 text-foreground',
        props.class
      )
    "
  >
    <slot />
  </TabsList>
</template>
