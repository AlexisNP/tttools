<script setup lang="ts">
import { type HTMLAttributes, computed } from "vue"
import { TabsTrigger, type TabsTriggerProps, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import { tabTrigger } from "@/lib/interactive"

const props = defineProps<TabsTriggerProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})

const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <TabsTrigger v-bind="forwardedProps" :class="cn(tabTrigger, props.class)">
    <slot />
  </TabsTrigger>
</template>
