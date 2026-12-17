<script setup lang="ts">
import { PopoverAnchor } from "reka-ui"
import {
  CalendarEvent as CalendarEventTile,
  CalendarEventCard,
  CalendarEventDetails,
  CalendarMoon,
  CalendarOrphansEventCard,
  CalendarSearchListsEventCallout,
  UiLabel,
  UiPopover,
  UiSwitch
} from "#components"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { rpgColors, type RPGColor } from "@@/models/Color"
import { moonPhases } from "@@/models/Moon"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitThemed from "../components/KitThemed.vue"
import { EVENT_COLOUR, EVENT_HOVER, LOW_CONTRAST_COLOURS } from "../knownIssues"

const { baseEvents, moons, defaultDate } = storeToRefs(useCalendar())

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
const tiles = computed(() =>
  tileColours.map((color) => {
    const event = colourEvent(color)
    return { color, plain: event, hidden: { ...event, hidden: true } }
  })
)

const tileRows = ["red", "sky", "black"].map((color) => ({ key: color, label: color }))
const tileIssues = {
  "sky:default": EVENT_COLOUR,
  "sky:hover": EVENT_HOVER,
  "sky:focus": EVENT_COLOUR,
  "black:hover": EVENT_HOVER,
  "red:hover": EVENT_HOVER
}
const cardColours: RPGColor[] = ["red", "amber", "emerald", "sky", "violet", "black"]
const cardRows = [
  { key: "violet", label: "with a category" },
  { key: "none", label: "without" }
]

const longEvent = computed(() => baseEvents.value.find((event) => event.endDate))
const repeatedEvent = computed(() => baseEvents.value.find((event) => event.repeat))
const privateEvent = computed(() => baseEvents.value.find((event) => event.category?.hidden))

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

/** The details popover only opens on an anchor: the switch opens both side by side */
const detailsOpen = ref(false)
</script>

<template>
  <KitSection
    id="events"
    title="Events"
    description="Event tiles, cards, search callouts, orphaned event cards, the details popover and moons, fed by the kit's calendar (the Gregorian template, with today fixed on 15 June 2026)."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Event tile, in each colour (plain, then private)</h3>
      <KitThemed>
        <div class="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4 lg:grid-cols-5">
          <KitSpecimen
            v-for="tile in tiles"
            :key="tile.color"
            :known-issue="LOW_CONTRAST_COLOURS.includes(tile.color) ? EVENT_COLOUR : undefined"
          >
            <div class="grid w-full gap-1">
              <CalendarEventTile :event="tile.plain" />
              <CalendarEventTile :event="tile.hidden" />
            </div>
          </KitSpecimen>
        </div>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="tileRows"
      :states="['default', 'hover', 'focus']"
      caption="Event tile states"
      :known-issues="tileIssues"
    >
      <template #default="{ row }">
        <div class="w-32">
          <CalendarEventTile :event="colourEvent(row.key as RPGColor)" />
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
        <UiLabel for="kit-pin-details">Open: a multi-day event, and a private one</UiLabel>
      </div>
      <div class="grid gap-4 md:grid-cols-2">
        <div
          v-for="event in [longEvent, privateEvent]"
          :key="event?.id"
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
