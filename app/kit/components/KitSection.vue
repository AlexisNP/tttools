<script setup lang="ts">
defineProps<{
  id: string
  title: string
  description?: string
}>()
</script>

<template>
  <section :id="id" :data-testid="`kit-section-${id}`" class="scroll-mt-20 space-y-6">
    <header class="space-y-1">
      <h2 class="text-2xl font-bold">{{ title }}</h2>
      <p v-if="description" class="max-w-prose text-sm text-muted-foreground">
        {{ description }}
      </p>
    </header>

    <slot />
  </section>
</template>
