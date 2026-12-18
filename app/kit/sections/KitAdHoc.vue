<script setup lang="ts">
import { PhLinkBreak, PhWarning } from "@phosphor-icons/vue"
import { UiBadge, UiButton, UiInput } from "#components"
import { INCOHERENCE_GROUPS, INCOHERENCES } from "../incoherences"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitThemed from "../components/KitThemed.vue"
import { PANEL_FIELD, RED_TEXT } from "../knownIssues"

/** The underlined title fields, their classes copied from each source as they are today */
const titleRows = [
  {
    key: "event-title-create",
    label: "event title (CreateEvent.vue:77)",
    class:
      "w-full -my-1 py-1 -mx-1 px-1 text-lg border-b bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
  },
  {
    key: "event-title-update",
    label: "event title (UpdateEvent.vue:94)",
    class:
      "w-full -my-1 py-1 -mx-1 px-1 text-lg border-b-[1px] bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
  },
  {
    key: "event-location-create",
    label: "event place (CreateEvent.vue:146)",
    class:
      "w-full -my-1 py-2 px-2 text-sm border-b bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
  },
  {
    key: "event-location-update",
    label: "event place (UpdateEvent.vue:167)",
    class:
      "w-full -my-1 py-2 px-2 text-sm border-b-[1px] bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
  },
  {
    key: "calendar-name",
    label: "calendar name (calendar Create.vue:256, Update.vue:458)",
    class:
      "w-full py-2 -mx-1 px-1 text-xl border-b bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
  },
  {
    key: "world-name-create",
    label: "world name (world Create.vue:80)",
    class:
      "w-full -my-1 py-2 -mx-1 px-1 text-xl border-b-[1px] bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
  },
  {
    key: "world-name-update",
    label: "world name (world Update.vue:141)",
    class:
      "w-full -my-1 py-2 -mx-1 px-1 text-xl border-b bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
  },
  {
    key: "editor",
    label: "description editor (Editor.vue:329; a div, never invalid)",
    class:
      "overflow-y-auto md:text-sm border-b bg-transparent focus-within:outline-hidden hover:not-focus-within:border-primary focus-within:border-ring invalid:border-destructive"
  }
]

const errorTexts = [
  { class: "text-sm text-destructive", source: "Seasons.vue:147, Categories.vue:78…" },
  { class: "text-xs text-destructive", source: "MathTab.vue:151, EmailLogin.vue:61" },
  { class: "text-red-500", source: "CreateEvent.vue:180, UpdateEvent.vue:202…" }
]

const panels = [
  {
    class: "flex flex-wrap items-center gap-2 rounded-md bg-slate-200 text-slate-900 p-2",
    source: "LeapRules.vue:105"
  },
  {
    class: "flex p-1 gap-2 items-center text-slate-900 bg-slate-200 rounded-md pr-1",
    source: "Weeks.vue:152 (MonthList.vue:184 alike)"
  }
]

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
    <KitMatrix
      :rows="titleRows"
      :states="['default', 'hover', 'focus', 'invalid']"
      caption="Underlined title fields, one per source (invalid: required and empty)"
      stack
    >
      <template #default="{ row, state }">
        <div class="w-56 px-2 py-1">
          <div v-if="row.key === 'editor'" :class="row.class">Market day, at dawn.</div>
          <input
            v-else
            type="text"
            :class="row.class"
            :value="state === 'invalid' ? '' : 'Market day'"
            :required="state === 'invalid'"
            placeholder="Title"
            :aria-label="row.label"
          />
        </div>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Error text, in its three styles</h3>
      <KitThemed>
        <ul class="space-y-3">
          <li v-for="style in errorTexts" :key="style.class">
            <KitSpecimen :known-issue="style.class.includes('red-') ? RED_TEXT : undefined">
              <p :class="style.class">The name is already used by another month.</p>
            </KitSpecimen>
            <p class="text-2xs text-muted-foreground">{{ style.class }} · {{ style.source }}</p>
          </li>
        </ul>
      </KitThemed>
      <p class="max-w-prose text-xs text-muted-foreground">
        The wrong-field borders are in Fields, in the Input grid, with their states.
      </p>
    </div>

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

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Slate panels, with no dark variant</h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="space-y-3">
            <div v-for="(panel, index) in panels" :key="panel.source" class="space-y-1">
              <KitSpecimen :known-issue="PANEL_FIELD">
                <div :class="[panel.class, 'w-full']">
                  <span class="w-5 shrink-0 text-center text-sm font-bold">{{ index + 1 }}</span>
                  <UiInput
                    :model-value="index ? 'Monday' : 'Every 4 years'"
                    :aria-label="`Panel field ${index + 1} (${theme})`"
                    class="max-w-48"
                  />
                </div>
              </KitSpecimen>
              <p class="text-2xs text-muted-foreground">{{ panel.source }}</p>
            </div>
          </div>
        </template>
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
