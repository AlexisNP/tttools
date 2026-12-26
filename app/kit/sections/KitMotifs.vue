<script setup lang="ts">
import type { Component } from "vue"
import {
  SceneDrawingHeaderCamp,
  SceneDrawingHeaderDunes,
  SceneDrawingHeaderMoon,
  SceneDrawingHeaderPines,
  SceneDrawingHeaderStones,
  SceneDrawingHeaderTide,
  SceneDrawingHeaderTown
} from "#components"
import { WORLD_SCENES, type WorldScene } from "@@/models/World"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"
import KitPhoneFrame from "../components/KitPhoneFrame.vue"

const eras = [
  { label: "Founding of Vel, 612" },
  { label: "The Long Winter, 890" },
  { label: "Second Kingdom, 1104" },
  { label: "The Sundering, 1320" }
]
const today = "Today, 1452"
const caption = "From the founding of Vel in 612 to today, 1452"

const bands = [
  {
    drawing: "explore",
    title: "Explore worlds",
    text: "Calendars other people share with everyone."
  },
  ...WORLD_SCENES.map((drawing) => ({
    drawing,
    title: "The Shattered Coast",
    text: "Public, 42 events"
  }))
] as const

const landscapes: Record<WorldScene, Component> = {
  pines: SceneDrawingHeaderPines,
  moon: SceneDrawingHeaderMoon,
  stones: SceneDrawingHeaderStones,
  tide: SceneDrawingHeaderTide,
  dunes: SceneDrawingHeaderDunes,
  camp: SceneDrawingHeaderCamp,
  town: SceneDrawingHeaderTown
}

const grounds = [
  { name: "Paper", class: "bg-background" },
  { name: "Sheet", class: "rounded-lg border bg-card" },
  { name: "Kraft band", class: "rounded-xl bg-muted" }
]
</script>

<template>
  <KitSection
    id="motifs"
    title="Motifs"
    description="The ridge and its family of drawings, the ruler of ages, the grain and the mark. They belong to the front matter only: never in the calendar, the sidebar, forms or dialogs, except the grain of callouts and the landscape picker."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Front page band</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>HomeHero</code>: a grained paper band with a 14px radius, 600px high once it is 768px
        wide. The ridge fills it and the ruler sits over its foot. Narrower, the columns stack, the
        band grows with its text and the ridge keeps 384px at its foot. It lays itself out on its
        own width, so the phone frame shows the 375px layout at any window size.
      </p>
      <KitThemed stack>
        <HomeHero title-tag="h2" data-testid="kit-motif-hero" />
      </KitThemed>
      <KitThemed>
        <KitPhoneFrame>
          <HomeHero title-tag="h2" />
        </KitPhoneFrame>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Foot ridge</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        At the foot of an empty list, 72px high, under its content.
      </p>
      <KitThemed>
        <div
          data-testid="kit-motif-foot"
          class="grain max-w-sm overflow-hidden rounded-lg border bg-card text-card-foreground"
        >
          <div class="space-y-1 p-6">
            <p>No calendar is listed yet.</p>
          </div>
          <Ridge variant="foot" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Card landscapes</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>SceneFoot</code>: seven drawings in the ridge's colours, one per world. They keep
        their proportions. On a card wider than 512px the drawing stays on the right and fades out
        on its left.
      </p>
      <KitThemed>
        <div class="grid gap-4 sm:grid-cols-2" data-testid="kit-motif-scenes">
          <div
            v-for="scene in WORLD_SCENES"
            :key="scene"
            class="grain overflow-hidden rounded-lg border bg-card text-card-foreground"
          >
            <p class="p-6 text-sm">{{ scene }}</p>
            <SceneFoot :scene />
          </div>
        </div>
      </KitThemed>
      <KitThemed stack>
        <div class="grain max-w-160 overflow-hidden rounded-lg border bg-card text-card-foreground">
          <p class="p-6 text-sm">town, 640px wide</p>
          <SceneFoot scene="town" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Page header bands</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>SceneBand</code>: the constellations for the explore page, the landscape of a world
        without a banner. The band grows with its text, which never sits on the drawing. Below 768px
        the drawing goes under the text.
      </p>
      <KitThemed v-for="band in bands" :key="band.drawing" stack>
        <SceneBand :drawing="band.drawing">
          <h2 class="font-display text-title">{{ band.title }}</h2>
          <p class="text-muted-foreground">{{ band.text }}</p>
        </SceneBand>
      </KitThemed>
      <KitThemed v-for="band in bands" :key="band.drawing">
        <KitPhoneFrame>
          <SceneBand :drawing="band.drawing">
            <h2 class="font-display text-title">{{ band.title }}</h2>
            <p class="text-muted-foreground">{{ band.text }}</p>
          </SceneBand>
        </KitPhoneFrame>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Link previews</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The picture apps such as Discord show under a shared link, at the size of a chat: a
        calendar's landscape, or the site's own. <code>pnpm previews:build</code> saves the light
        ones as 1200 by 630 files in <code>public/images/previews</code>. Run it again after a
        change to a drawing.
      </p>
      <KitThemed stack>
        <div class="flex flex-wrap gap-4">
          <div
            v-for="scene in WORLD_SCENES"
            :key="scene"
            class="relative aspect-40/21 w-full max-w-100 overflow-hidden bg-background"
            :data-testid="`link-preview-${scene}`"
          >
            <component
              :is="landscapes[scene]"
              class="absolute inset-x-0 bottom-0 h-[124%] w-full"
            />
          </div>
          <div
            class="relative aspect-40/21 w-full max-w-100 overflow-hidden bg-background"
            data-testid="link-preview-site"
          >
            <Ridge variant="foot" class="absolute inset-x-0 bottom-0 h-3/5!" />
            <Mark class="absolute top-8 left-8 origin-top-left scale-175" />
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Dividers</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>SceneDivider</code>: the moons go between two worlds of a profile, the line that
        climbs into the range on top of the public footer.
      </p>
      <KitThemed stack>
        <div class="grid gap-12 py-4" data-testid="kit-motif-dividers">
          <SceneDivider drawing="moons" />
          <SceneDivider drawing="ridge" />
        </div>
      </KitThemed>
      <KitThemed>
        <KitPhoneFrame>
          <div class="grid gap-12 py-4">
            <SceneDivider drawing="moons" />
            <SceneDivider drawing="ridge" />
          </div>
        </KitPhoneFrame>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Icon pattern</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>ScenePattern</code>, the <code>icon-pattern</code> class on kraft, behind the pages
        that were not found. Text never sits on it, only on a sheet.
      </p>
      <KitThemed>
        <ScenePattern class="min-h-96 rounded-xl" data-testid="kit-motif-pattern">
          <div class="space-y-3">
            <Heading level="h3">World not found</Heading>
            <p class="text-sm">The link is not valid, or the world has been deleted or archived.</p>
          </div>
        </ScenePattern>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Ruler of ages</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        24 ticks, a longer one every 6. On a ruler narrower than 576px only the first era and today
        show; the hidden caption gives the whole span.
      </p>
      <KitThemed>
        <AgesRuler data-testid="kit-motif-ruler" :eras :today :caption />
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Grain</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The <code>grain</code> class. Its strength is <code>--grain-strength</code>, set per mode in
        the theme editor. Never under a field, an event tile or the calendar. Callouts
        (<code>WarningNote</code>) and the moderators' card of reported content carry it wherever
        they sit, dialogs and forms included.
      </p>
      <KitThemed>
        <div class="grid gap-4 sm:grid-cols-3">
          <div
            v-for="ground in grounds"
            :key="ground.name"
            :data-testid="`kit-motif-grain-${ground.name.toLowerCase().replace(' ', '-')}`"
            :class="['grain flex h-40 items-end p-4 text-sm', ground.class]"
          >
            {{ ground.name }}
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Mark</h3>
      <KitThemed>
        <div class="flex flex-wrap items-center gap-8">
          <Mark />
          <Mark to="/" />
        </div>
      </KitThemed>
    </div>
  </KitSection>
</template>
