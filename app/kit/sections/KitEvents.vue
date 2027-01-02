<script setup lang="ts">
import { PopoverAnchor } from "reka-ui"
import {
  CalendarEvent as CalendarEventButton,
  CalendarEventCard,
  CalendarEventCharacter,
  CalendarEventCharacterDetails,
  CalendarEventDetails,
  CalendarEventTile,
  CalendarMoon,
  CalendarOrphansEventCard,
  CalendarSearchListsEventCallout,
  CharacterMentionCard,
  RichText,
  UiLabel,
  UiPopover,
  UiSwitch
} from "#components"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { CalendarCharacter } from "@@/models/Characters"
import { rpgColors, type RPGColor } from "@@/models/Color"
import { moonPhases } from "@@/models/Moon"
import type { CharacterDate } from "#shared/utils/calendar"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"
import { findKitMention, kitMention, kitMentioned, type KitMentioned } from "../kitMentions"

const { baseEvents, currentCharacterDates, moons, defaultDate } = storeToRefs(useCalendar())

/** The kit calendar's event in each colour's own category (see `kitCalendar`) */
function colourEvent(color: RPGColor | "none"): CalendarEvent {
  const event =
    color === "none"
      ? baseEvents.value.find((event) => !event.category && !event.hidden)
      : baseEvents.value.find(
          (event) => event.category?.name === color && event.category.color === color
        )
  return event ?? { title: color, startDate: defaultDate.value }
}

const tileColours = [...rpgColors, "none"] as const
const tileRows = tileColours.map((color) => ({ key: color, label: color }))

const characterRows = [
  { key: "birth", label: "birth", name: "Nene Reed" },
  { key: "birthday", label: "birthday", name: "Ysolde Marrow", age: 34 },
  { key: "death", label: "death", name: "Hask" },
  { key: "long", label: "long name", name: "Aldous Penhallow of Corvane", age: 108 }
]
type CharacterRow = (typeof characterRows)[number]

const characterOf = ({ name }: CharacterRow): CalendarCharacter => ({
  id: 1,
  shortId: "kit",
  name,
  hidden: false
})
const characterDate = ({ key, age }: CharacterRow): CharacterDate => ({
  kind: key === "birth" || key === "death" ? key : "birthday",
  date: defaultDate.value,
  age
})

const cardColours: RPGColor[] = ["red", "amber", "emerald", "sky", "violet", "black"]
const cardRows = [
  { key: "violet", label: "with a category" },
  { key: "none", label: "without" }
]

const longEvent = computed(() => baseEvents.value.find((event) => event.endDate))
const repeatedEvent = computed(() => baseEvents.value.find((event) => event.repeat))
const privateEvent = computed(() => baseEvents.value.find((event) => event.category?.hidden))

const severalCategories = computed<CalendarEvent>(() => ({
  ...(longEvent.value ?? colourEvent("red")),
  category: { id: 101, name: "battles", color: "red" },
  secondaryCategories: [
    { id: 102, name: "feasts", color: "amber" },
    { id: 103, name: "plots", color: "violet", secret: true }
  ]
}))
const privateCategories = computed<CalendarEvent>(() => ({
  ...colourEvent("sky"),
  secondaryCategories: [
    { id: 104, name: "secret council", color: "violet", hidden: true },
    { id: 105, name: "betrayals", color: "red", hidden: true }
  ]
}))
const manyCategories = computed<CalendarEvent>(() => ({
  ...colourEvent("emerald"),
  secondaryCategories: [
    "Harvest festivals of the northern valleys and their distant hills",
    "harbour",
    "trade",
    "guilds",
    "the sunken observatory",
    "weather",
    "omens",
    "royal visits",
    "duels"
  ].map((name, index) => ({ id: 110 + index, name, secret: index > 6 }))
}))

/** As the orphaned events page lists them: their dates are as stored */
const orphanedEvent = computed<CalendarEvent>(() => ({
  id: 9001,
  title: "Feast of the old month",
  startDate: { day: 4, month: -1, year: defaultDate.value.year },
  removedMonths: { startDate: "Brumelune" },
  orphaned: true,
  category: colourEvent("amber").category
}))
const brokenEvent = computed<CalendarEvent>(() => ({
  id: 9002,
  title: "Ends before it starts",
  startDate: { ...defaultDate.value, day: 20 },
  endDate: { ...defaultDate.value, day: 10 },
  category: colourEvent("sky").category
}))

const moonColor = computed(() => moons.value?.[0]?.color ?? "#e5e7eb")
const moonShadow = computed(() => moons.value?.[0]?.shadowColor ?? "#1f2937")

const cards = computed(() =>
  currentCharacterDates.value.filter(({ date }) => date.kind === "birthday")
)

const mentionRows: { key: KitMentioned; label: string }[] = [
  { key: "portrait", label: "with a portrait" },
  { key: "plain", label: "without" }
]
const mentionText = `<p>${kitMention("portrait")} opens the harbour at dawn. ${kitMention("plain")} counts the ships, and ${kitMention("long")} writes them down.</p>`
const mentionCards: { key: KitMentioned; label: string; withButton?: boolean }[] = [
  { key: "portrait", label: "with a portrait" },
  { key: "plain", label: "without a portrait" },
  { key: "private", label: "private (its GM only)" },
  { key: "moderated", label: "hidden by moderation (its GM only)" },
  { key: "long", label: "long texts" },
  { key: "portrait", label: "opened by touch", withButton: true }
]

/** The details popover only opens on an anchor: the switch opens both side by side */
const detailsOpen = ref(false)
</script>

<template>
  <KitSection
    id="events"
    title="Events"
    description="Event tiles, cards, search callouts, orphaned event cards, character links and their card, the details popover and moons, fed by the kit's calendar (the Gregorian template, with today fixed on 15 June 2026)."
  >
    <KitMatrix
      :rows="tileRows"
      :states="['default', 'hover', 'focus']"
      caption="Event tile, in each pigment: plain, private, then hidden by moderation"
    >
      <template #default="{ row }">
        <div class="grid w-32 gap-1">
          <CalendarEventButton :event="colourEvent(row.key as RPGColor | 'none')" />
          <CalendarEventButton
            :event="{ ...colourEvent(row.key as RPGColor | 'none'), hidden: true }"
          />
          <CalendarEventButton
            :event="{
              ...colourEvent(row.key as RPGColor | 'none'),
              moderation: { hiddenAt: '2026-06-15T10:00:00Z' }
            }"
          />
        </div>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        Event tile without its details, in a list of events to delete
      </h3>
      <KitThemed>
        <ul class="grid max-w-md gap-1" data-testid="kit-event-tiles">
          <li v-for="color in cardColours" :key="color" class="min-w-0">
            <CalendarEventTile :event="colourEvent(color)" />
          </li>
          <li class="min-w-0"><CalendarEventTile :event="colourEvent('none')" /></li>
          <li class="min-w-0">
            <CalendarEventTile :event="{ ...colourEvent('sky'), hidden: true }" />
          </li>
          <li class="min-w-0">
            <CalendarEventTile
              :event="{
                ...colourEvent('sky'),
                moderation: { hiddenAt: '2026-06-15T10:00:00Z' }
              }"
            />
          </li>
        </ul>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="characterRows"
      :states="['default', 'hover', 'focus']"
      caption="Character's date: plain, private, then hidden by moderation"
    >
      <template #default="{ row }">
        <div class="grid w-36 gap-1">
          <CalendarEventCharacter :character="characterOf(row)" :date="characterDate(row)" />
          <CalendarEventCharacter
            :character="{ ...characterOf(row), hidden: true }"
            :date="characterDate(row)"
          />
          <CalendarEventCharacter
            :character="{
              ...characterOf(row),
              moderation: { hiddenAt: '2026-06-15T10:00:00Z' }
            }"
            :date="characterDate(row)"
          />
        </div>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Event card (as="article", the orphaned events page)</h3>
      <KitThemed>
        <div class="grid gap-3 sm:grid-cols-2">
          <CalendarEventCard
            v-for="color in cardColours"
            :key="color"
            :event="colourEvent(color)"
          />
          <CalendarEventCard :event="colourEvent('none')" />
          <CalendarEventCard v-if="longEvent" :event="longEvent" />
          <CalendarEventCard :event="{ ...colourEvent('sky'), hidden: true }" />
          <CalendarEventCard v-if="privateEvent" :event="privateEvent" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        Event card with several categories: one hidden from visitors, two that make it private, then
        ten
      </h3>
      <KitThemed>
        <div class="grid gap-3 sm:grid-cols-2" data-testid="kit-event-categories">
          <CalendarEventCard :event="severalCategories" />
          <CalendarEventCard :event="privateCategories" />
          <CalendarEventCard :event="manyCategories" />
        </div>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="cardRows"
      :states="['default', 'hover', 'focus']"
      caption='Event card (as="button", the search results)'
      stack
    >
      <template #default="{ row }">
        <div class="w-64">
          <CalendarEventCard :event="colourEvent(row.key as RPGColor)" as="button" />
        </div>
      </template>
    </KitMatrix>

    <KitMatrix
      :rows="mentionRows"
      :states="['default', 'hover', 'focus']"
      caption="Character link in a description"
    >
      <template #default="{ row }">
        <RichText
          class="content text-sm whitespace-nowrap"
          :html="`<p>${kitMention(row.key)}</p>`"
          :mention="findKitMention"
        />
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        Character links on each pigment, then on a private event
      </h3>
      <KitThemed>
        <div class="grid gap-3 pl-2 sm:grid-cols-2" data-testid="kit-mentions">
          <div
            v-for="color in tileColours"
            :key="color"
            :class="`element-${color}`"
            class="event-callout grain px-4 py-3 text-sm"
          >
            <RichText class="content" :html="mentionText" :mention="findKitMention" />
          </div>
          <div class="event-callout is-hidden grain element-sky px-4 py-3 text-sm">
            <RichText class="content" :html="mentionText" :mention="findKitMention" />
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Character card, opened from a link</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        Hovering or focusing a link opens it, and a click goes to the character's page. On a touch
        screen the first tap opens the card with its button, and a second tap goes to the page.
      </p>
      <KitThemed>
        <div class="flex flex-wrap items-start gap-4" data-testid="kit-mention-cards">
          <div v-for="{ key, label, withButton } in mentionCards" :key="label" class="space-y-1">
            <p class="text-2xs text-muted-foreground">{{ label }}</p>
            <div
              class="w-72 max-w-full rounded-lg border border-popover-border bg-popover p-3.5 text-popover-foreground shadow-overlay"
            >
              <CharacterMentionCard
                :character="kitMentioned[key]"
                to="#events"
                :with-button="withButton"
              />
            </div>
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Search callout (a repeated event, a multi-day one)</h3>
      <KitThemed>
        <div class="grid gap-3 sm:grid-cols-2">
          <CalendarSearchListsEventCallout v-if="repeatedEvent" :event="repeatedEvent" />
          <CalendarSearchListsEventCallout v-if="longEvent" :event="longEvent" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Orphaned events page card (orphaned, then broken)</h3>
      <KitThemed>
        <div class="grid gap-3 sm:grid-cols-2">
          <CalendarOrphansEventCard :event="orphanedEvent" kind="orphaned" />
          <CalendarOrphansEventCard :event="brokenEvent" kind="broken" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Event details popover</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        It opens at the end of the page, so it follows the page's mode only. The calendar's store is
        read-only here, so the GM's actions menu does not show.
      </p>
      <div class="flex items-center gap-2">
        <UiSwitch id="kit-pin-details" v-model="detailsOpen" data-testid="kit-pin-details" />
        <UiLabel for="kit-pin-details"
          >Open: a multi-day event, a private one, one with several categories, one with ten, a
          birthday, and a private character's</UiLabel
        >
      </div>
      <div class="grid gap-4 md:grid-cols-2">
        <div
          v-for="(event, index) in [longEvent, privateEvent, severalCategories, manyCategories]"
          :key="index"
          class="flex h-[26rem] items-end justify-center rounded-lg border"
        >
          <UiPopover v-if="event" :open="detailsOpen">
            <PopoverAnchor class="size-px" />
            <CalendarEventDetails
              :event="event"
              side="top"
              @open-auto-focus="(e: Event) => e.preventDefault()"
            />
          </UiPopover>
        </div>
        <div
          v-for="{ character, date } in cards"
          :key="character.id"
          class="flex h-[20rem] items-end justify-center rounded-lg border"
        >
          <UiPopover :open="detailsOpen">
            <PopoverAnchor class="size-px" />
            <CalendarEventCharacterDetails
              :character
              :date
              side="top"
              @open-auto-focus="(e: Event) => e.preventDefault()"
            />
          </UiPopover>
        </div>
      </div>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Moon, in each phase, then private</h3>
      <KitThemed>
        <ul class="flex flex-wrap items-center gap-4">
          <li v-for="(phase, index) in moonPhases" :key="phase" class="grid justify-items-center">
            <CalendarMoon
              :phase="index"
              :color="moonColor"
              :shadow-color="moonShadow"
              class="size-8"
            />
            <span class="text-2xs text-muted-foreground">{{ phase }}</span>
          </li>
          <li class="grid justify-items-center">
            <CalendarMoon
              :phase="4"
              :color="moonColor"
              :shadow-color="moonShadow"
              hidden
              class="size-8"
            />
            <span class="text-2xs text-muted-foreground">private</span>
          </li>
        </ul>
      </KitThemed>
    </div>
  </KitSection>
</template>
