<script setup lang="ts">
import { INCOHERENCE_GROUPS, INCOHERENCES } from "../incoherences"
import KitSection from "../components/KitSection.vue"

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
    title="Incoherences"
    description="What the kit found inconsistent and the restyle left for later. Each entry names the places in the app that do it."
  >
    <div class="space-y-4" data-testid="kit-incoherences">
      <h3 class="text-sm font-semibold">
        {{ INCOHERENCES.length }} entries, from <code>app/kit/incoherences.ts</code>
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
