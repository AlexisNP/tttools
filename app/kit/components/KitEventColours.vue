<script setup lang="ts">
import { rpgColors } from "@@/models/Color"
import { contrastRatio, resolvedColor } from "../color"
import { useKitRefresh } from "../useKitRefresh"

/** The category colours, and the grey of events without a category */
const colours = [...rpgColors, "none"] as const

interface Ratios {
  /** The ink on the tint */
  plain: number
  /** A private event's text on the page or on a day cell, whichever is worse */
  private: number
}

const root = useTemplateRef<HTMLElement>("root")
const ratios = ref<Record<string, Ratios>>({})

const isLow = (colour: string) => {
  const ratio = ratios.value[colour]
  return !!ratio && Math.min(ratio.plain, ratio.private) < 4.5
}

useKitRefresh(() => {
  if (!root.value) return
  ratios.value = Object.fromEntries(
    Array.from(root.value.querySelectorAll<HTMLElement>("[data-colour]")).map((item) => {
      const plain = item.querySelector<HTMLElement>("[data-tile=plain]")!
      const hidden = item.querySelector<HTMLElement>("[data-tile=private]")!
      const text = resolvedColor(hidden, "--private-color")
      return [
        item.dataset.colour,
        {
          plain: contrastRatio(
            resolvedColor(plain, "--fg-color"),
            resolvedColor(plain, "--bg-color")
          ),
          private: Math.min(
            contrastRatio(text, resolvedColor(hidden, "--background")),
            contrastRatio(text, resolvedColor(hidden, "--card"))
          )
        }
      ]
    })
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
      :data-colour="colour"
      :data-kit-known-issue="isLow(colour) ? '' : undefined"
    >
      <span
        :class="`element-${colour}`"
        class="event-button block rounded-sm px-2 py-1 text-xs font-semibold"
        data-tile="plain"
      >
        {{ colour }}
      </span>
      <span
        :class="`element-${colour}`"
        class="event-button is-hidden block rounded-sm px-2 py-1 text-xs"
        data-tile="private"
      >
        {{ colour }} (private)
      </span>
      <span
        class="block text-2xs text-muted-foreground tabular-nums"
        data-testid="kit-event-ratio"
        :data-low="isLow(colour) || undefined"
      >
        {{ ratios[colour]?.plain.toFixed(2) ?? "…" }}:1, private
        {{ ratios[colour]?.private.toFixed(2) ?? "…" }}:1
        <span v-if="isLow(colour)" class="font-semibold text-destructive">below 4.5</span>
      </span>
    </li>
  </ul>
</template>
