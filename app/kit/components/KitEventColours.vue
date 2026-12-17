<script setup lang="ts">
import { rpgColors } from "@@/models/Color"
import { contrastRatio, resolvedColor } from "../color"
import { useKitRefresh } from "../useKitRefresh"

/** The category colours, and the grey of events without a category */
const colours = [...rpgColors, "none"] as const

const root = useTemplateRef<HTMLElement>("root")
const ratios = ref<Record<string, number>>({})

useKitRefresh(() => {
  if (!root.value) return
  ratios.value = Object.fromEntries(
    Array.from(root.value.querySelectorAll<HTMLElement>("[data-colour]")).map((tile) => [
      tile.dataset.colour,
      contrastRatio(resolvedColor(tile, "--fg-color"), resolvedColor(tile, "--bg-color"))
    ])
  )
})
</script>

<template>
  <ul ref="root" class="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-2">
    <!-- A colour under 4.5:1 says so below it: axe has nothing to add -->
    <li
      v-for="colour in colours"
      :key="colour"
      class="space-y-1"
      :data-kit-known-issue="(ratios[colour] ?? 21) < 4.5 ? '' : undefined"
    >
      <span
        :data-colour="colour"
        :class="`element-${colour}`"
        class="event-button block rounded-sm px-2 py-1 text-xs font-semibold"
      >
        {{ colour }}
      </span>
      <span
        :class="`element-${colour}`"
        class="event-button is-hidden block rounded-sm px-2 py-1 text-xs"
      >
        {{ colour }} (private)
      </span>
      <span class="block text-2xs text-muted-foreground tabular-nums">
        {{ ratios[colour]?.toFixed(2) ?? "…" }}:1
        <span v-if="(ratios[colour] ?? 21) < 4.5" class="font-semibold text-destructive">
          below 4.5
        </span>
      </span>
    </li>
  </ul>
</template>
