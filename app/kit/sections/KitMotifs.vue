<script setup lang="ts">
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const eras = [
  { label: "Founding of Vel, 612" },
  { label: "The Long Winter, 890" },
  { label: "Second Kingdom, 1104" },
  { label: "The Sundering, 1320" }
]
const today = "Today, 1452"
const caption = "From the founding of Vel in 612 to today, 1452"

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
    description="The ridge, the ruler of ages, the grain and the mark. They belong to the front matter only: never in the calendar, the sidebar, forms or dialogs."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Hero band</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The ridge fills a grained paper band with a 14px radius, 600px high (360px below 768px). The
        ruler sits over its foot.
      </p>
      <KitThemed stack>
        <div
          data-testid="kit-motif-hero"
          class="grain relative h-[360px] overflow-hidden rounded-xl border bg-background md:h-[600px]"
        >
          <Ridge class="absolute inset-0 -z-2" />
          <div class="absolute inset-x-6 bottom-6 md:inset-x-12 md:bottom-10">
            <AgesRuler :eras :today :caption />
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Foot ridge</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        At the foot of a world card, 72px high, under the card's content.
      </p>
      <KitThemed>
        <div
          data-testid="kit-motif-foot"
          class="grain max-w-sm overflow-hidden rounded-lg border bg-card text-card-foreground"
        >
          <div class="space-y-1 p-6">
            <Heading level="h3">Vel and the Northern Reaches</Heading>
            <p class="text-caption text-muted-foreground">3 calendars, 128 events</p>
          </div>
          <Ridge variant="foot" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Ruler of ages</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        24 ticks, a longer one every 6. Below 640px only the first era and today show; the hidden
        caption gives the whole span.
      </p>
      <KitThemed>
        <AgesRuler data-testid="kit-motif-ruler" :eras :today :caption />
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Grain</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The <code>grain</code> class. Its strength is <code>--grain-strength</code>, set per mode in
        the theme editor. Never under a field, an event tile or the calendar.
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
