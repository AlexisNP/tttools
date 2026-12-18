<script lang="ts" setup>
type HeadingLevel = "h0" | "h1" | "h2" | "h3"

interface HeadingProps {
  level?: HeadingLevel
}

withDefaults(defineProps<HeadingProps>(), {
  level: "h2"
})
</script>

<template>
  <h1 v-if="level === 'h0'" class="flex font-display text-display">
    <slot />
  </h1>
  <h1 v-else-if="level === 'h1'" class="flex font-display text-title">
    <slot />
  </h1>
  <h2 v-else-if="level === 'h2'" class="flex font-display text-section">
    <slot />
  </h2>
  <h3 v-else-if="level === 'h3'" class="flex font-display text-card-title">
    <slot />
  </h3>
</template>
