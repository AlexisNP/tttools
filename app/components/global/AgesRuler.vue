<script setup lang="ts">
/**
 * The ruler of ages: a line of 24 ticks with the eras under it, today last. On a ruler narrower
 * than 576px only the first era and today show; the caption tells the whole span to screen
 * readers. It measures its own width, so it behaves the same in the kit's phone frame.
 */
defineProps<{
  eras: { label: string }[]
  /** The present, as words around a number: "Today, 1452" */
  today: string
  caption: string
}>()

const TICKS = 24
</script>

<template>
  <figure class="@container w-full">
    <div
      class="grid grid-cols-24 items-start border-t border-foreground"
      aria-hidden="true"
      data-testid="ages-ruler-ticks"
    >
      <span
        v-for="index in TICKS"
        :key="index"
        :class="['border-l border-foreground', (index - 1) % 6 === 0 ? 'h-2' : 'h-1']"
      />
    </div>
    <ol class="mt-2 flex justify-between gap-4 text-xs text-muted-foreground">
      <li v-for="(era, index) in eras" :key="index" :class="index > 0 && '@max-xl:hidden'">
        {{ era.label }}
      </li>
      <li aria-current="date" class="flex items-center gap-1.5 text-accent-strong">
        <span class="size-2 shrink-0 bg-accent" aria-hidden="true" />
        {{ today }}
      </li>
    </ol>
    <figcaption class="sr-only">{{ caption }}</figcaption>
  </figure>
</template>
