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
import { ClientOnly, RichText } from "#components"
import { focusRing } from "@/lib/interactive"
import KitContrastTable from "../components/KitContrastTable.vue"
import KitEventColours from "../components/KitEventColours.vue"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitSwatches from "../components/KitSwatches.vue"
import KitThemed from "../components/KitThemed.vue"

const textSizes = [
  { name: "text-2xs", class: "text-2xs" },
  { name: "text-xs", class: "text-xs" },
  { name: "text-sm", class: "text-sm" },
  { name: "text-base", class: "text-base" },
  { name: "text-lg", class: "text-lg" },
  { name: "text-xl", class: "text-xl" },
  { name: "text-2xl", class: "text-2xl" },
  { name: "text-3xl", class: "text-3xl" },
  { name: "text-4xl", class: "text-4xl" }
]

const weights = [
  { name: "font-normal", class: "font-normal" },
  { name: "font-medium", class: "font-medium" },
  { name: "font-semibold", class: "font-semibold" },
  { name: "font-bold", class: "font-bold" }
]

const radii = ["rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-full"]
const shadows = ["shadow-xs", "shadow", "shadow-md", "shadow-lg"]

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

// Client only: in development, server rendering fails on importing the sanitizer ("FilterXSS
// is not a constructor"), a problem of RichText itself
const richText = `<h1>Heading 1</h1><h2>Heading 2</h2><h3>Heading 3</h3><h4>Heading 4</h4>
<p>A paragraph with <strong>bold</strong>, <em>italic</em>, <code>code</code> and
<a href="#foundations">a link</a>.</p>
<ul><li>A list item</li><li>Another one</li></ul>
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
          <ul class="space-y-2">
            <li v-for="size in textSizes" :key="size.name" class="flex items-baseline gap-4">
              <span class="w-20 shrink-0 font-mono text-2xs text-muted-foreground">
                {{ size.name }}
              </span>
              <span :class="size.class" class="truncate">The calendar of the Tenth Age</span>
            </li>
          </ul>
          <ul class="flex flex-wrap gap-x-6 gap-y-2">
            <li v-for="weight in weights" :key="weight.name" :class="weight.class">
              {{ weight.name }}
            </li>
          </ul>
          <ul class="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <li>foreground</li>
            <li class="text-muted-foreground">muted-foreground</li>
            <li class="text-primary-strong">primary-strong</li>
            <li class="text-accent-strong">accent-strong</li>
            <li class="text-destructive">destructive</li>
          </ul>
          <div class="grid gap-6 md:grid-cols-2">
            <div class="space-y-2">
              <p class="font-mono text-2xs text-muted-foreground">.content (static pages: about)</p>
              <ClientOnly><RichText class="content" :html="richText" /></ClientOnly>
            </div>
            <div class="space-y-2">
              <p class="font-mono text-2xs text-muted-foreground">
                RichText .content-editor (descriptions; styled from Editor.vue)
              </p>
              <ClientOnly><RichText class="content-editor" :html="richText" /></ClientOnly>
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
