<script setup lang="ts">
import {
  PhCaretDown,
  PhGear,
  PhMagnifyingGlass,
  PhPencilSimple,
  PhPlus,
  PhTrash,
  PhWarning,
  PhX
} from "@phosphor-icons/vue"
import { RichText } from "#components"
import { focusRing } from "@/lib/interactive"
import KitContrastTable from "../components/KitContrastTable.vue"
import KitEventColours from "../components/KitEventColours.vue"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitSwatches from "../components/KitSwatches.vue"
import KitThemed from "../components/KitThemed.vue"
import { findKitMention, kitDeletedMention, kitMention } from "../kitMentions"

/** DESIGN.md's type scale: the sans for text, Bacasime Antique for titles from 21px */
const textSizes = [
  { name: "text-2xs", class: "text-2xs", use: "old size, to remove when nothing uses it" },
  { name: "text-xs", class: "text-xs font-medium", use: "labels, event tiles (12, weight 500)" },
  { name: "text-caption", class: "text-caption", use: "captions, help text (13)" },
  { name: "text-sm", class: "text-sm", use: "controls, navigation (14)" },
  { name: "text-base", class: "text-base", use: "body (15)" },
  { name: "text-card-title", class: "font-display text-card-title", use: "card title (21)" },
  { name: "text-section", class: "font-display text-section", use: "section, month name (26)" },
  { name: "text-title", class: "font-display text-title", use: "page title (48)" },
  { name: "text-display", class: "font-display text-display", use: "front page only (62)" }
]

const weights = [
  { name: "font-normal", class: "font-normal" },
  { name: "font-medium", class: "font-medium" },
  { name: "font-bold", class: "font-bold" }
]

/** Digits of different widths: they line up only if the face has tabular figures */
const figures = ["1111", "0000", "1452", "8888"]

const radii = ["rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-full"]
const shadows = ["shadow-xs", "shadow", "shadow-md", "shadow-lg", "shadow-overlay"]

const icons = [
  PhPlus,
  PhX,
  PhGear,
  PhTrash,
  PhPencilSimple,
  PhMagnifyingGlass,
  PhCaretDown,
  PhWarning
]
const iconSizes = [14, 15, 16, 17, 18, 20, 24]
const iconWeights = ["regular", "light", "bold", "fill"] as const

const richText = `<h2>Heading 2</h2><h3>Heading 3</h3><h4>Heading 4</h4>
<p>A paragraph with <strong>bold</strong>, <em>italic</em>, <code>code</code> and
<a href="#foundations">a link</a>.</p>
<p>${kitMention("portrait")} has a portrait, ${kitMention("plain")} has none, and
${kitDeletedMention} is deleted.</p>
<ul><li>A list item</li><li>Another one</li></ul><ol><li>A first step</li><li>A second</li></ol>
<blockquote>A quote</blockquote><hr><p>After the rule.</p>`
</script>

<template>
  <KitSection
    id="foundations"
    title="Foundations"
    description="The theme's values (app/assets/theme.css), the event colours (_colors.css), type, shape and icons."
  >
    <div class="space-y-3">
      <h3 class="text-lg font-semibold">Colour tokens</h3>
      <KitThemed><KitSwatches /></KitThemed>
    </div>

    <div class="space-y-3">
      <h3 class="text-lg font-semibold">Contrast</h3>
      <p class="max-w-prose text-sm text-muted-foreground">
        WCAG ratios of the pairs the components use: 4.5:1 for text, 3:1 for borders and rings.
      </p>
      <KitThemed><KitContrastTable /></KitThemed>
    </div>

    <div class="space-y-3">
      <h3 class="text-lg font-semibold">Event colours</h3>
      <p class="max-w-prose text-sm text-muted-foreground">
        Category colours as event tiles, then as private events (dashed); the ratio is the tile's
        text on its colour.
      </p>
      <KitThemed><KitEventColours /></KitThemed>
    </div>

    <div class="space-y-3">
      <h3 class="text-lg font-semibold">Type</h3>
      <KitThemed>
        <div class="space-y-6">
          <ul class="space-y-3">
            <li
              v-for="size in textSizes"
              :key="size.name"
              class="flex flex-col gap-1 md:flex-row md:items-baseline md:gap-4"
            >
              <span class="w-64 shrink-0 font-mono text-2xs text-muted-foreground">
                {{ size.name }}: {{ size.use }}
              </span>
              <span :class="size.class" class="min-w-0">The calendar of the Tenth Age</span>
            </li>
          </ul>
          <p class="max-w-[38rem]">
            Body text, 15px on a 1.6 line height, kept under about 75 characters a line. It is the
            <strong>14th of Brumelune, 1452</strong>, and the moon is waxing gibbous on The
            Shattered Coast. Les accents aussi : « Été, hiver, œuvre, ça. »
          </p>
          <ul class="flex flex-wrap gap-x-6 gap-y-2">
            <li v-for="weight in weights" :key="weight.name" :class="weight.class">
              {{ weight.name }}
            </li>
          </ul>
          <div class="flex flex-wrap gap-8" data-testid="kit-figures">
            <div class="space-y-1">
              <p class="font-mono text-2xs text-muted-foreground">proportional</p>
              <p v-for="figure in figures" :key="figure">{{ figure }}</p>
            </div>
            <div class="space-y-1">
              <p class="font-mono text-2xs text-muted-foreground">tabular-nums</p>
              <p v-for="figure in figures" :key="figure" class="tabular-nums">{{ figure }}</p>
            </div>
          </div>
          <ul class="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <li>foreground</li>
            <li class="text-muted-foreground">muted-foreground</li>
            <li class="text-primary-strong">primary-strong</li>
            <li class="text-accent-strong">accent-strong</li>
            <li class="text-destructive">destructive</li>
          </ul>
          <div class="grid gap-6 md:grid-cols-2">
            <div class="space-y-2">
              <p class="font-mono text-2xs text-muted-foreground">
                .content on a page (about), body size
              </p>
              <RichText class="content" :html="richText" :mention="findKitMention" />
            </div>
            <div class="space-y-2">
              <p class="font-mono text-2xs text-muted-foreground">
                .content in a description (event card, text-sm)
              </p>
              <RichText class="content text-sm" :html="richText" :mention="findKitMention" />
            </div>
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-3">
      <h3 class="text-lg font-semibold">Shape</h3>
      <KitThemed>
        <div class="space-y-6">
          <ul class="flex flex-wrap gap-4">
            <li v-for="radius in radii" :key="radius" class="space-y-1 text-center">
              <span :class="radius" class="block size-16 border-2 border-primary bg-muted" />
              <span class="font-mono text-2xs text-muted-foreground">{{ radius }}</span>
            </li>
          </ul>
          <ul class="flex flex-wrap gap-6">
            <li v-for="shadow in shadows" :key="shadow" class="space-y-1 text-center">
              <span :class="shadow" class="block size-16 rounded-md border bg-card" />
              <span class="font-mono text-2xs text-muted-foreground">{{ shadow }}</span>
            </li>
          </ul>
          <KitSpecimen state="focus" label="Focus ring (focusRing, --ring)">
            <span :class="focusRing" class="inline-block rounded-md border px-3 py-2 text-sm">
              Focused
            </span>
          </KitSpecimen>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-3">
      <h3 class="text-lg font-semibold">Icons</h3>
      <p class="max-w-prose text-sm text-muted-foreground">
        Phosphor, at every size and weight the app uses.
      </p>
      <KitThemed>
        <div class="space-y-4">
          <div v-for="size in iconSizes" :key="size" class="flex flex-wrap items-center gap-3">
            <span class="w-10 shrink-0 font-mono text-2xs text-muted-foreground">{{ size }}</span>
            <component :is="icon" v-for="(icon, index) in icons" :key="index" :size="size" />
          </div>
          <div
            v-for="weight in iconWeights"
            :key="weight"
            class="flex flex-wrap items-center gap-3"
          >
            <span class="w-10 shrink-0 font-mono text-2xs text-muted-foreground">{{ weight }}</span>
            <component
              :is="icon"
              v-for="(icon, index) in icons"
              :key="index"
              :size="20"
              :weight="weight"
            />
          </div>
        </div>
      </KitThemed>
    </div>
  </KitSection>
</template>
