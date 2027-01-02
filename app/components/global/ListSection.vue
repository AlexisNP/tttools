<script setup lang="ts">
import { textLink } from "@/lib/interactive"

defineProps<{
  title: string
  all?: { to: string; label: string }
}>()
</script>

<template>
  <section class="@container flex flex-col gap-4">
    <div class="space-y-1">
      <div class="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div class="flex min-w-0 items-baseline gap-4">
          <Heading level="h2">
            <span class="min-w-0 wrap-break-word">{{ title }}</span>
          </Heading>
          <NuxtLink
            v-if="all"
            :to="all.to"
            :class="[textLink, 'shrink-0 text-sm @max-xl:hidden']"
            data-testid="list-section-all"
          >
            {{ all.label }}
          </NuxtLink>
        </div>
        <div v-if="$slots.action" class="shrink-0">
          <slot name="action" />
        </div>
      </div>
      <p v-if="$slots.hint" class="text-sm text-muted-foreground">
        <slot name="hint" />
      </p>
    </div>

    <slot />

    <NuxtLink
      v-if="all"
      :to="all.to"
      :class="[textLink, 'self-start text-sm @xl:hidden']"
      data-testid="list-section-all-below"
    >
      {{ all.label }}
    </NuxtLink>
  </section>
</template>
