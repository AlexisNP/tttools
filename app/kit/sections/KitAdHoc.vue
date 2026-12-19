<script setup lang="ts">
import { PhLinkBreak, PhWarning } from "@phosphor-icons/vue"
import { UiBadge, UiButton } from "#components"
import { INCOHERENCE_GROUPS, INCOHERENCES } from "../incoherences"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

/** `detail` with its names in backticks set apart, without any HTML from the data */
function detailParts(detail: string) {
  return detail.split("`").map((text, index) => ({ text, code: index % 2 === 1 }))
}

const groups = INCOHERENCE_GROUPS.map((group) => ({
  group,
  entries: INCOHERENCES.filter((entry) => entry.group === group)
})).filter((group) => group.entries.length)
</script>

<template>
  <KitSection
    id="ad-hoc"
    title="Ad-hoc patterns and incoherences"
    description="Patterns the app copies from file to file instead of using a component, shown as they are today (their classes copied from the source named under each), then everything the kit found to settle in the restyle."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Warnings: the amber box and the orphan count</h3>
      <KitThemed>
        <div class="flex flex-wrap items-start gap-6">
          <div class="max-w-sm space-y-1">
            <p class="flex items-start gap-2 rounded-md border border-amber-500/60 p-3 text-sm">
              <PhWarning size="18" class="shrink-0 text-amber-500" />
              Primo holds 3 events: they will be kept, as orphaned events.
            </p>
            <p class="text-2xs text-muted-foreground">calendar/form/Update.vue:560</p>
          </div>
          <div class="space-y-1">
            <UiButton variant="secondary" size="icon" class="relative" aria-label="3 orphans">
              <PhLinkBreak size="20" weight="light" />
              <span
                class="absolute -top-1.5 -right-1.5 grid place-items-center min-w-5 h-5 px-1 rounded-full bg-amber-500 text-black text-xs font-bold tabular-nums"
                aria-hidden="true"
              >
                3
              </span>
            </UiButton>
            <p class="text-2xs text-muted-foreground">OrphansCTA.vue:27</p>
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Grey category badges (event cards and details)</h3>
      <KitThemed>
        <div class="space-y-1">
          <div class="element-violet event-callout flex gap-1 p-3">
            <UiBadge
              class="mix-blend-luminosity font-bold bg-gray-300 dark:bg-gray-800 lowercase"
              variant="secondary"
            >
              feasts
            </UiBadge>
            <UiBadge
              class="mix-blend-luminosity bg-gray-300 dark:bg-gray-800 lowercase"
              variant="secondary"
            >
              market
            </UiBadge>
          </div>
          <p class="text-2xs text-muted-foreground">calendar/event/Card.vue:95, 104</p>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-4" data-testid="kit-incoherences">
      <h3 class="text-lg font-semibold">
        Incoherences ({{ INCOHERENCES.length }}, from <code>app/kit/incoherences.ts</code>)
      </h3>
      <section v-for="{ group, entries } in groups" :key="group" class="space-y-2">
        <h4 class="text-sm font-semibold capitalize">{{ group }}</h4>
        <ul class="grid gap-3 lg:grid-cols-2">
          <li
            v-for="entry in entries"
            :key="entry.id"
            class="space-y-1 rounded-lg border p-3"
            :data-testid="`kit-incoherence-${entry.id}`"
          >
            <p class="text-sm font-semibold">{{ entry.title }}</p>
            <p class="text-sm text-muted-foreground">
              <template v-for="(part, index) in detailParts(entry.detail)" :key="index">
                <code v-if="part.code" class="rounded bg-muted px-1 text-xs text-foreground">
                  {{ part.text }}
                </code>
                <template v-else>{{ part.text }}</template>
              </template>
            </p>
            <details class="text-xs text-muted-foreground">
              <summary class="cursor-pointer">
                {{ entry.places.length }} place{{ entry.places.length > 1 ? "s" : "" }}
              </summary>
              <ul class="mt-1 font-mono break-all">
                <li v-for="place in entry.places" :key="place">{{ place }}</li>
              </ul>
            </details>
          </li>
        </ul>
      </section>
    </div>
  </KitSection>
</template>
