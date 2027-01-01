<script setup lang="ts">
import {
  CalendarInputCategories,
  CalendarInputEventCategories,
  CalendarInputDateShift,
  CalendarInputMentionEditor,
  CalendarInputMentionList,
  CalendarInputRPGDate,
  CalendarInputVisibility,
  CategoryBulkOptions,
  CategoryPicker,
  CharacterInputRelationshipTarget,
  ClientOnly,
  InputColor,
  InputContentState,
  InputEditor,
  InputFileDrop,
  InputHexColor,
  RichText,
  UiLabel,
  WorldInputScene
} from "#components"
import { EVENT_CATEGORIES_MAX, type CalendarEvent } from "@@/models/CalendarEvent"
import type { Category, LinkedCategory } from "@@/models/Category"
import { CHARACTER_CATEGORIES_MAX, type CalendarCharacter } from "@@/models/Characters"
import type { RPGColor } from "@@/models/Color"
import type { DateShiftUnit, RPGDate } from "@@/models/Date"
import type { ContentState } from "@@/models/Entity"
import type { RelationshipTarget } from "@@/models/Relationships"
import type { WorldScene } from "@@/models/World"
import type { CategoryChangeMap } from "~/utils/category/categoryChanges"
import { toFormCategories, type FormCategory } from "~/utils/category/categoryForm"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitThemed from "../components/KitThemed.vue"
import { findKitMention, kitMention, kitMentioned, kitPeople } from "../kitMentions"
import { kitEvents } from "../kitMap"

const characterCategories: Category[] = [
  { id: 1, name: "crew of the Grey Heron", color: "sky", hidden: false },
  { id: 2, name: "forgers", color: "violet", hidden: true },
  { id: 3, name: "house Marrow", color: "amber", hidden: false },
  { id: 4, name: "port merchants", color: "emerald", hidden: false }
]

const characterPicker = {
  kind: "character" as const,
  categories: characterCategories,
  max: CHARACTER_CATEGORIES_MAX,
  fullText: `A character has at most ${CHARACTER_CATEGORIES_MAX} categories.`
}

const eventCategories: Category[] = [
  { id: 1, name: "battles", color: "red", hidden: false },
  { id: 2, name: "births in the royal family", color: "lime", hidden: false },
  { id: 3, name: "conspiracies", color: "violet", hidden: false },
  { id: 4, name: "feasts", color: "amber", hidden: false },
  { id: 5, name: "fires", color: "orange", hidden: false },
  { id: 6, name: "GM notes", color: "black", hidden: true },
  { id: 7, name: "journeys of the Grey Heron", color: "sky", hidden: false },
  { id: 8, name: "markets", color: "emerald", hidden: false },
  { id: 9, name: "treaties between the harbour towns", color: "teal", hidden: false },
  { id: 10, name: "trials", color: "indigo", hidden: false },
  { id: 11, name: "weddings", color: "rose", hidden: false }
]

const eventPicker = {
  kind: "event" as const,
  categories: eventCategories,
  max: EVENT_CATEGORIES_MAX,
  fullText: `An event has at most ${EVENT_CATEGORIES_MAX} categories.`
}

const relationshipTargets: RelationshipTarget[] = [
  {
    type: "character",
    id: -1,
    name: "Ysolde Marrow",
    portraitPath: "https://picsum.photos/id/1027/560/700",
    isPrivate: false
  },
  {
    type: "character",
    id: -2,
    name: "The Pale Reeve",
    portraitPath: "https://picsum.photos/id/338/560/700",
    isPrivate: true
  },
  { type: "character", id: -3, name: "Nene Adair", isPrivate: false },
  { type: "category", id: -4, name: "port merchants", color: "emerald", isPrivate: false },
  { type: "category", id: -5, name: "forgers", color: "violet", isPrivate: true },
  kitEvents.siege,
  kitEvents.feast,
  kitEvents.pact
]

const [crew, , house] = characterCategories as [Category, Category, Category]
const severalCharacters = [[crew, house], [house], [house]]

const { defaultDate, categories: calendarCategories } = storeToRefs(useCalendar())

const sampleHtml =
  "<p>The <strong>market</strong> opens at dawn, in the <em>main square</em>.</p><ul><li>Bread</li><li>Cheese</li></ul>"

const sampleLine =
  '<p>New release <strong>in two hours</strong>. <a href="/rules">Read more</a></p>'

const sampleMentions = `<p>On the third day, ${kitMention("portrait")} opens the harbour to ${kitMention("plain")}.</p>`

const loadPeople = () =>
  new Promise<CalendarCharacter[]>((resolve) => setTimeout(resolve, 600, kitPeople))

const mentionLists: {
  key: string
  label: string
  status: "loading" | "ready" | "error"
  characters: CalendarCharacter[]
  query?: string
}[] = [
  {
    key: "found",
    label: "after “@al”",
    status: "ready",
    characters: mentionRows(kitPeople, "al"),
    query: "al"
  },
  {
    key: "private",
    label: "a private character",
    status: "ready",
    characters: [kitMentioned.private, kitMentioned.plain]
  },
  { key: "loading", label: "loading", status: "loading", characters: [] },
  { key: "none", label: "nothing found", status: "ready", characters: [] },
  { key: "error", label: "not loaded", status: "error", characters: [] }
]

function sampleEvent(...linked: LinkedCategory[]): CalendarEvent {
  const [category, ...secondaryCategories] = linked.map((other) => ({ ...other }))
  return { title: "Sample", startDate: { ...defaultDate.value }, category, secondaryCategories }
}
const ofColour = (color: RPGColor) =>
  calendarCategories.value.find((category) => category.name === color)!
const privateCategory = calendarCategories.value.find(({ hidden }) => hidden)!

/** One set of values per copy, so that the light and dark copies can be tried apart */
function sampleValues() {
  return {
    color: "violet" as RPGColor | undefined,
    subtleColor: "teal" as RPGColor | undefined,
    clearableColor: undefined as RPGColor | undefined,
    hex: "#7c3aed",
    worldState: "draft" as ContentState,
    privateCalendar: { state: "draft" as ContentState, listOnExplore: false },
    publicCalendar: { state: "published" as ContentState, listOnExplore: true },
    scene: "tide" as WorldScene,
    date: { ...defaultDate.value } as RPGDate | null,
    amount: "3",
    badAmount: "0",
    unit: "months" as DateShiftUnit,
    emptyDate: null as RPGDate | null,
    html: sampleHtml,
    line: sampleLine,
    mentions: sampleMentions,
    characterCategories: [1, 2, 3],
    secretCategories: [3],
    noCategories: [] as number[],
    categoryChanges: new Map() as CategoryChangeMap,
    eventCategories: [1, 3, 6],
    secretEventCategories: [3],
    noEventCategories: [] as number[],
    allEventCategories: eventCategories.slice(0, EVENT_CATEGORIES_MAX).map(({ id }) => id!),
    eventInForm: sampleEvent(ofColour("red"), ofColour("amber"), {
      ...ofColour("violet"),
      secret: true
    }),
    privateEventInForm: sampleEvent(ofColour("sky"), privateCategory),
    droppedFile: null as string | null,
    noTarget: null as RelationshipTarget | null,
    target: kitEvents.siege as RelationshipTarget | null,
    privateTarget: relationshipTargets[1]! as RelationshipTarget | null,
    // Two with the same name, so that the list shows its issue
    categories: toFormCategories([
      { name: "Feasts", color: "amber", hidden: false },
      { name: "GM notes", color: "black", hidden: true },
      { name: "feasts", color: "rose", hidden: false }
    ]) as FormCategory[]
  }
}
const values = reactive({ page: sampleValues(), dark: sampleValues() })
</script>

<template>
  <KitSection
    id="app-inputs"
    title="App inputs"
    description="The app's own inputs: colours, visibility, world landscape, rich text, calendar dates, files to import, event categories and a character's categories."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Colour and hex colour</h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="grid gap-1.5">
              <UiLabel :for="`kit-color-${theme}`">App colour (normal)</UiLabel>
              <InputColor :id="`kit-color-${theme}`" v-model="values[theme].color" />
            </div>
            <div class="grid gap-1.5">
              <UiLabel :for="`kit-color-subtle-${theme}`">App colour (subtle)</UiLabel>
              <InputColor
                :id="`kit-color-subtle-${theme}`"
                v-model="values[theme].subtleColor"
                theme="subtle"
              />
            </div>
            <div class="grid gap-1.5">
              <UiLabel :for="`kit-color-clearable-${theme}`">App colour (clearable, none)</UiLabel>
              <InputColor
                :id="`kit-color-clearable-${theme}`"
                v-model="values[theme].clearableColor"
                clearable
              />
            </div>
            <div class="grid gap-1.5">
              <UiLabel :for="`kit-hex-${theme}`">Any colour (the moons')</UiLabel>
              <InputHexColor
                :id="`kit-hex-${theme}`"
                v-model="values[theme].hex"
                label="Moon colour"
              />
            </div>
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Visibility (a world, a private calendar, a public one)</h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="grid gap-6" data-testid="kit-visibility">
            <div class="grid gap-3">
              <UiLabel :for="`kit-world-state-${theme}`">Visibility</UiLabel>
              <InputContentState
                :id="`kit-world-state-${theme}`"
                v-model="values[theme].worldState"
                kind="world"
              />
            </div>
            <CalendarInputVisibility
              :id="`kit-private-calendar-${theme}`"
              v-model:state="values[theme].privateCalendar.state"
              v-model:list-on-explore="values[theme].privateCalendar.listOnExplore"
            />
            <CalendarInputVisibility
              :id="`kit-public-calendar-${theme}`"
              v-model:state="values[theme].publicCalendar.state"
              v-model:list-on-explore="values[theme].publicCalendar.listOnExplore"
            />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">World landscape</h3>
      <KitThemed>
        <template #default="{ theme }">
          <WorldInputScene
            v-model="values[theme].scene"
            :aria-label="`Landscape (${theme})`"
            data-testid="kit-input-scene"
          />
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Rich text editor, and the same text as shown</h3>
      <!-- Tiptap only runs in the browser -->
      <ClientOnly>
        <KitThemed stack>
          <template #default="{ theme }">
            <div class="grid gap-4 sm:grid-cols-2">
              <InputEditor v-model="values[theme].html" />
              <RichText class="content" :html="values[theme].html" />
            </div>
          </template>
        </KitThemed>
      </ClientOnly>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        Rich text editor for one paragraph, with links, and the same text as shown
      </h3>
      <ClientOnly>
        <KitThemed stack>
          <template #default="{ theme }">
            <div class="grid gap-4 sm:grid-cols-2">
              <InputEditor v-model="values[theme].line" links single-paragraph />
              <RichText class="content" :html="values[theme].line" />
            </div>
          </template>
        </KitThemed>
      </ClientOnly>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Event description with character links, and as shown</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        Type @ or press the @ button, then a name. The arrows and Enter choose, Escape closes the
        list, and Backspace deletes a whole link. The list follows the page's mode only.
      </p>
      <ClientOnly>
        <KitThemed stack>
          <template #default="{ theme }">
            <div class="grid gap-4 sm:grid-cols-2" :data-testid="`kit-mention-editor-${theme}`">
              <div>
                <p :id="`kit-mentions-${theme}`" class="mb-1.5 text-sm font-medium">Description</p>
                <CalendarInputMentionEditor
                  v-model="values[theme].mentions"
                  :load="loadPeople"
                  :labelledby="`kit-mentions-${theme}`"
                  disable-blocks
                />
              </div>
              <RichText
                class="content text-sm"
                :html="values[theme].mentions"
                :mention="findKitMention"
              />
            </div>
          </template>
        </KitThemed>
      </ClientOnly>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">The list of characters after an @</h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="flex flex-wrap items-start gap-4" data-testid="kit-mention-lists">
            <div
              v-for="{ key, label, status, characters, query } in mentionLists"
              :key
              class="max-w-full space-y-1"
            >
              <p class="text-2xs text-muted-foreground">{{ label }}</p>
              <div
                class="w-76 max-w-full rounded-lg border border-popover-border bg-popover p-1 text-popover-foreground shadow-overlay"
              >
                <CalendarInputMentionList
                  :id="`kit-mention-list-${key}-${theme}`"
                  :status
                  :characters
                  :query
                />
              </div>
            </div>
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Calendar date (set, then empty)</h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="flex flex-wrap gap-4">
            <CalendarInputRPGDate v-model="values[theme].date" />
            <CalendarInputRPGDate v-model="values[theme].emptyDate" placeholder="Pick a date" />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Amount of time (valid, then refused)</h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="grid max-w-80 gap-4">
            <CalendarInputDateShift
              v-model:amount="values[theme].amount"
              v-model:unit="values[theme].unit"
              :test-id="`kit-shift-${theme}`"
            />
            <CalendarInputDateShift
              v-model:amount="values[theme].badAmount"
              v-model:unit="values[theme].unit"
              :min="1"
              error="A whole number from 1 to 1,000,000."
              :test-id="`kit-bad-shift-${theme}`"
            />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">File to import (pick or drop one; reading it; disabled)</h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="grid gap-4" :data-testid="`kit-file-drop-${theme}`">
            <div class="grid gap-1.5">
              <InputFileDrop
                label="Choose a file or drop it here"
                hint="A characters file exported from TTTools."
                :test-id="`kit-file-${theme}`"
                @file="values[theme].droppedFile = $event.name"
              />
              <p v-if="values[theme].droppedFile" class="text-caption text-muted-foreground">
                File received: {{ values[theme].droppedFile }}
              </p>
            </div>
            <InputFileDrop
              label="Choose a file or drop it here"
              hint="A characters file exported from TTTools."
              loading
              loading-text="Reading the file…"
              :test-id="`kit-file-loading-${theme}`"
            />
            <InputFileDrop
              label="Choose a file or drop it here"
              hint="A characters file exported from TTTools."
              disabled
              :test-id="`kit-file-disabled-${theme}`"
            />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Event categories (one private, two with the same name)</h3>
      <KitThemed>
        <template #default="{ theme }">
          <!-- The same name twice shows the error, in red text -->
          <KitSpecimen>
            <CalendarInputCategories v-model="values[theme].categories" class="w-full" />
          </KitSpecimen>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        An event's categories (shown, private, hidden for this event; none; ten, the most it can
        have)
      </h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="grid gap-4" :data-testid="`kit-event-categories-${theme}`">
            <CategoryPicker
              v-model="values[theme].eventCategories"
              v-model:secret-ids="values[theme].secretEventCategories"
              v-bind="eventPicker"
              :aria-label="`Event categories (${theme})`"
            />
            <CategoryPicker
              v-model="values[theme].noEventCategories"
              v-bind="eventPicker"
              :aria-label="`No event category (${theme})`"
            />
            <CategoryPicker
              v-model="values[theme].allEventCategories"
              v-bind="eventPicker"
              :aria-label="`Ten event categories (${theme})`"
            />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        An event's categories in its form, with the colour of several shown ones, then a private one
      </h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="grid gap-6" :data-testid="`kit-event-form-categories-${theme}`">
            <CalendarInputEventCategories v-model="values[theme].eventInForm" />
            <CalendarInputEventCategories v-model="values[theme].privateEventInForm" />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        A character's categories (shown, private, hidden for this character; none; not loaded yet),
        then those of several characters
      </h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="grid gap-4" :data-testid="`kit-character-categories-${theme}`">
            <CategoryPicker
              v-model="values[theme].characterCategories"
              v-model:secret-ids="values[theme].secretCategories"
              v-bind="characterPicker"
              :aria-label="`Categories (${theme})`"
            />
            <CategoryPicker
              v-model="values[theme].noCategories"
              v-bind="characterPicker"
              :aria-label="`No category (${theme})`"
            />
            <CategoryPicker
              :model-value="[1, 3]"
              :secret-ids="[3]"
              v-bind="characterPicker"
              disabled
              :aria-label="`Not loaded (${theme})`"
            />
            <CategoryBulkOptions
              v-model="values[theme].categoryChanges"
              kind="character"
              :categories="characterCategories"
              :linked="severalCharacters"
            />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        The other end of a relationship (nothing chosen, an event chosen, chosen and private;
        loading, not loaded). The tabs show when there are events to choose.
      </h3>
      <KitThemed>
        <template #default="{ theme }">
          <div class="grid gap-6" :data-testid="`kit-relationship-target-${theme}`">
            <CharacterInputRelationshipTarget
              v-model="values[theme].noTarget"
              :targets="relationshipTargets"
            />
            <CharacterInputRelationshipTarget
              v-model="values[theme].target"
              :targets="relationshipTargets"
            />
            <CharacterInputRelationshipTarget
              v-model="values[theme].privateTarget"
              :targets="relationshipTargets"
            />
            <CharacterInputRelationshipTarget :model-value="null" />
            <CharacterInputRelationshipTarget :model-value="null" has-failed />
          </div>
        </template>
      </KitThemed>
    </div>
  </KitSection>
</template>
