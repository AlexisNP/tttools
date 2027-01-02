<script setup lang="ts">
import {
  CalendarCharacterMenu,
  CalendarPreviewCard,
  CardError,
  CardLoading,
  CharacterPortrait,
  CharacterPreviewCard,
  CharacterRelationshipRow,
  CharacterRelationshipRows,
  LazyMapCanvas,
  ListAddButton,
  ListSection,
  MapPreviewCard,
  WorldPreviewCard
} from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Character } from "@@/models/Characters"
import type { RelationshipMap } from "@@/models/RelationshipMaps"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import { WORLD_SCENES, type World } from "@@/models/World"
import { itemKey } from "~/utils/character/relationshipMap"
import { kitCalendar } from "../kitCalendar"
import {
  kitEvents,
  kitLink,
  kitMapItems,
  kitMapRelationships,
  kitLargeMapItems,
  kitLargeMapRelationships,
  kitVisitorMapItems,
  kitVisitorMapRelationships
} from "../kitMap"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitThemed from "../components/KitThemed.vue"

const { locale } = useI18n()
const user = useSupabaseUser()

/** The kit's calendar as the lists load it, with an event count */
const calendar = computed<Calendar>(() => ({
  ...kitCalendar(locale.value as "en" | "fr"),
  eventNb: [{ count: 42 }],
  createdAt: "2026-05-02T12:00:00Z",
  updatedAt: "2026-06-14T12:00:00Z"
}))

const states = ["published", "draft", "archived"] as const

/** A long French name, to check that titles wrap at 375px */
const longName = "Chroniques des Royaumes oubliés et de la Côte des Épées, troisième âge"

const world: World = {
  id: -1,
  name: "Kit world",
  description: "<p>A world to try the app's components on.</p>",
  color: "violet",
  state: "published",
  createdAt: "2026-05-01T12:00:00Z",
  updatedAt: "2026-06-14T12:00:00Z"
}

const authorId = "00000000-0000-4000-8000-000000000000"

const kitPortraits = {
  captain: "https://picsum.photos/id/1027/560/700",
  reeve: "https://picsum.photos/id/338/560/700",
  wide: "https://picsum.photos/id/64/1200/600",
  missing: "data:image/webp,missing"
}
const inYear = (year: number) => ({ day: 1, month: 0, year })
const characters: Character[] = [
  {
    id: -1,
    shortId: "kit-1",
    name: "Ysolde Marrow",
    description: "Harbour captain of Gullhaven. She owes her ship to nobody.",
    hidden: false,
    portraitPath: kitPortraits.captain,
    birth: inYear(1418),
    categories: [
      { id: -3, name: "crew of the Grey Heron", color: "sky", hidden: false },
      { id: -4, name: "house Marrow", color: "amber", hidden: false },
      { id: -1, name: "sailors", color: "blue", hidden: false }
    ]
  },
  {
    id: -2,
    shortId: "kit-2",
    name: "The Pale Reeve",
    description: "Collects the drowned's debts. Nobody has seen the face.",
    hidden: true,
    portraitPath: kitPortraits.reeve,
    birth: inYear(1377),
    death: inYear(1449)
  },
  {
    id: -3,
    shortId: "kit-3",
    name: "The keeper of the third bridge of Gullhaven",
    description: "Asks for a true story as a toll.",
    hidden: false,
    categories: [{ id: -2, name: "traitors", color: "red", hidden: true }],
    death: inYear(1450)
  },
  { id: -4, shortId: "kit-4", name: "Tobin", hidden: true },
  {
    id: -5,
    shortId: "kit-5",
    name: longName,
    description:
      "Rédige la chronique de chaque royaume depuis la chute de la capitale, et garde pour elle seule les pages qui pourraient déclencher une nouvelle guerre là-bas.",
    hidden: true,
    portraitPath: kitPortraits.wide,
    birth: inYear(-120),
    death: inYear(1449)
  },
  {
    id: -6,
    shortId: "kit-6",
    name: "Nene Adair",
    hidden: false,
    categories: [
      { id: -5, name: "port merchants", color: "emerald", hidden: false },
      { id: -6, name: "rebels", color: "violet", hidden: false, secret: true }
    ]
  }
]

const relationships: Relationship[] = [
  {
    id: -1,
    name: "big sister",
    hidden: false,
    target: {
      type: "character",
      id: -1,
      shortId: "kit-1",
      name: "Ysolde Marrow",
      portraitPath: kitPortraits.captain,
      isPrivate: false
    }
  },
  {
    id: -2,
    name: "supporter",
    hidden: false,
    target: { type: "category", id: -6, name: "rebels", color: "violet", isPrivate: false }
  },
  {
    id: -3,
    name: "owes her a ship",
    hidden: true,
    target: { type: "character", id: -6, shortId: "kit-6", name: "Nene Adair", isPrivate: false }
  },
  {
    id: -4,
    name: "sworn enemy",
    hidden: false,
    target: {
      type: "character",
      id: -2,
      shortId: "kit-2",
      name: "The Pale Reeve",
      portraitPath: kitPortraits.reeve,
      isPrivate: true
    }
  },
  {
    id: -5,
    name: "a transmis ses pages interdites avant de quitter la capitale, puis a tout nié",
    hidden: false,
    target: { type: "character", id: -5, shortId: "kit-5", name: longName, isPrivate: true }
  }
]

const eventRelationships: Relationship[] = [
  { id: -11, name: "strategist", hidden: false, target: kitEvents.siege },
  { id: -12, name: "organiser", hidden: false, target: kitEvents.feast },
  { id: -13, name: "witness", hidden: false, target: kitEvents.pact },
  { id: -14, name: "survivor", hidden: false, target: kitEvents.wreck }
]
const visitorRelationships = [
  ...relationships.slice(0, 2),
  ...eventRelationships.filter(({ target }) => !target.isPrivate)
]

const mapCards: RelationshipMap[] = [
  { id: 1, shortId: "kit-map-1", name: "Crew and rivals", hidden: false, itemNb: 7 },
  { id: 2, shortId: "kit-map-2", name: "What Port-Bas hides", hidden: true, itemNb: 1 }
]

const sampleMap = () => ({
  items: kitMapItems,
  relationships: kitMapRelationships,
  selected: "character-1" as string | undefined
})
const maps = reactive({ page: sampleMap(), dark: sampleMap() })
const arranging = reactive({
  page: useMapArranging(toRef(maps.page, "items")),
  dark: useMapArranging(toRef(maps.dark, "items"))
})

function linkOnMap(
  theme: "page" | "dark",
  { start, end }: { start: RelationshipTarget; end?: RelationshipTarget }
) {
  const map = maps[theme]
  if (end) map.relationships = kitLink(map.relationships, start, end)
  else map.selected = itemKey(start)
}

const [, withPortrait, , withoutPortrait] = kitCalendar("en").characters!
const menuStates = [
  { state: "default", label: "At rest" },
  { state: "hover", label: "Hover, and menu open" },
  { state: "focus", label: "Keyboard focus" }
]

const exploreColours = [undefined, "white", "emerald", undefined, "amber", "sky", "violet"] as const
const exploreNames = [
  "Reckoning of the Pinewardens",
  "Moon count of Brumelune",
  "The Standing Year",
  "Tides of the Shattered Coast",
  "Sand years",
  "Marching calendar",
  "Bells of Vel"
]
const exploreCards = WORLD_SCENES.map((scene, index) => ({
  scene,
  color: exploreColours[index],
  name: exploreNames[index]!
}))
</script>

<template>
  <KitSection
    id="cards"
    title="Cards"
    description="Calendar, world and character previews, as the dashboard and the world pages list them, and the add, error and loading cards. Cards are flat grained sheets; a linked card underlines its title on hover."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Calendar preview card</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The actions menu shows only to the calendar's GM: on the cards with actions, the kit makes
        you its GM when you are logged in.
      </p>
      <KitThemed>
        <div class="grid gap-4 sm:grid-cols-2">
          <CalendarPreviewCard
            v-for="state in states"
            :key="state"
            :calendar="{ ...calendar, state }"
            :gm-id="user?.sub"
            show-actions
          />
          <CalendarPreviewCard :calendar="{ ...calendar, color: undefined }" />
          <CalendarPreviewCard
            :calendar="{ ...calendar, color: 'white' }"
            :gm-id="user?.sub"
            show-actions
          />
          <CalendarPreviewCard :calendar="{ ...calendar, name: longName }" />
          <CalendarPreviewCard
            :calendar="calendar"
            :author="{ id: authorId, name: 'Tarn Hollow' }"
          />
          <CalendarPreviewCard :calendar="calendar" :author="{ id: authorId }" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Calendar preview card, main calendar</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        A world with several calendars marks its main one. On the others, the actions menu of the
        last card can make it the main one. Log in to see it.
      </p>
      <KitThemed>
        <div class="grid gap-4 sm:grid-cols-2" data-testid="kit-main-calendar">
          <CalendarPreviewCard :calendar="calendar" :gm-id="user?.sub" show-actions is-main />
          <CalendarPreviewCard :calendar="{ ...calendar, color: 'white' }" is-main />
          <CalendarPreviewCard :calendar="{ ...calendar, color: undefined }" is-main />
          <CalendarPreviewCard
            :calendar="{ ...calendar, name: longName, color: 'amber' }"
            :gm-id="user?.sub"
            show-actions
            is-main
          />
          <CalendarPreviewCard
            :calendar="{ ...calendar, name: 'Temple year', color: 'sky' }"
            :gm-id="user?.sub"
            show-actions
            can-be-main
          />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Explore cards, with their world's landscape</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The grid of the explore page, each card with the landscape of its world.
      </p>
      <KitThemed stack>
        <ul
          class="grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3"
          data-testid="kit-explore-scenes"
        >
          <li v-for="card in exploreCards" :key="card.scene">
            <CalendarPreviewCard
              :calendar="{ ...calendar, name: card.name, color: card.color }"
              :author="{ id: authorId, name: 'Tarn Hollow' }"
              :scene="card.scene"
            />
          </li>
        </ul>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">World preview card (without a banner)</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        At its foot, the landscape its GM chose. Its edit and delete buttons show on hover or focus.
        A banner needs a stored file, so the kit has none.
      </p>
      <KitThemed>
        <div class="grid gap-4 sm:grid-cols-2">
          <WorldPreviewCard :world="world" />
          <WorldPreviewCard
            :world="{ ...world, color: undefined, state: 'draft', scene: 'moon' }"
          />
          <WorldPreviewCard
            :world="{ ...world, name: longName, color: 'emerald', scene: 'camp' }"
          />
          <WorldPreviewCard :world="{ ...world, color: 'white', scene: 'town' }" />
          <WorldPreviewCard :world="{ ...world, color: 'black', scene: 'dunes' }" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Character preview card</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The portrait keeps the top of its image. Only the character's GM receives private
        characters, so only they see "Private". The keeper of the third bridge is private because
        its category is. Nene Adair is public, and the closed eye marks a category that only her GM
        sees. Without a portrait, a summary, a category or dates, the card leaves them out.
      </p>
      <KitThemed>
        <div class="grid gap-2 lg:grid-cols-2" data-testid="kit-characters">
          <CharacterPreviewCard
            v-for="character in characters"
            :key="character.id"
            :character
            :gm-id="user?.sub"
          />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Portrait box</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        On a character's page, 260px wide, and 132px on phones. The box is always 4:5. In order: a
        portrait, none, a wide image cut on both sides, a file that no longer exists. Then the
        square of the Characters page, 40px wide, and the thumbnail of the other lists, 32px wide,
        each with a portrait and without.
      </p>
      <KitThemed>
        <div class="flex flex-wrap items-start gap-4" data-testid="kit-portraits">
          <div class="w-65">
            <CharacterPortrait
              :image="kitPortraits.captain"
              :alt="$t('entity.character.portrait.alt', { name: 'Ysolde Marrow' })"
            />
          </div>
          <div class="w-65"><CharacterPortrait /></div>
          <div class="w-33">
            <CharacterPortrait
              :image="kitPortraits.wide"
              :alt="$t('entity.character.portrait.alt', { name: 'Ysolde Marrow' })"
            />
          </div>
          <div class="w-33"><CharacterPortrait :image="kitPortraits.missing" /></div>
          <CharacterPortrait :image="kitPortraits.captain" variant="row" />
          <CharacterPortrait variant="row" />
          <CharacterPortrait :image="kitPortraits.captain" variant="thumbnail" />
          <CharacterPortrait variant="thumbnail" />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Relationships of a character</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        In the side column of a character's page, 260px wide. The first list is the GM's: a
        character, a category, a relationship hidden from visitors, one with a private character,
        then long names. Each row has one mark at most, and "hidden" comes first. The second list
        has events: a plain one, a long one, a private one, and one whose date was deleted from the
        calendar. The third is what visitors see. It has tabs, because this character has
        relationships of both kinds.
      </p>
      <KitThemed>
        <div class="flex flex-wrap items-start gap-8" data-testid="kit-relationships">
          <div class="grid w-65 gap-3.5">
            <CharacterRelationshipRow
              v-for="relationship in relationships"
              :key="relationship.id"
              :relationship
            />
          </div>
          <div class="grid w-65 gap-3.5" data-testid="kit-relationships-events">
            <CharacterRelationshipRow
              v-for="relationship in eventRelationships"
              :key="relationship.id"
              :relationship
            />
          </div>
          <div class="w-65" data-testid="kit-relationships-visitor">
            <CharacterRelationshipRows
              :character="{ id: -1, name: 'Ilse Marrow' }"
              :model-value="visitorRelationships"
              read-only
            />
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Relationship map card</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        On the world's page, for its GM. The card says whether visitors can open the map, and how
        many items are on it.
      </p>
      <KitThemed>
        <div class="grid gap-2 lg:grid-cols-2" data-testid="kit-map-cards">
          <MapPreviewCard v-for="map in mapCards" :key="map.id" :map />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Relationship map</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>MapCanvas</code>, as its GM edits it. Drag a character, or move it with the arrow keys
        (with Shift, further). Drag a + to someone else to link them. An arrow reads "start is name
        to end": Ilse Marrow is big sister to Mira Marrow. Two people who are linked both ways have
        two curved arrows. Hidden names have a closed eye, and the arrow is dashed when all its
        names are hidden. Each name has its own colour, and the arrow takes it when all its names
        share it. Private characters have a closed eye too. An event is the calendar's tile with its
        date, dashed when it is private, with a warning when its date was deleted. Arrange places
        every item by its relationships; Undo stays until something else moves.
      </p>
      <KitThemed stack>
        <template #default="{ theme }">
          <div class="h-128 overflow-hidden rounded-lg border" :data-testid="`kit-map-${theme}`">
            <LazyMapCanvas
              :items="maps[theme].items"
              :relationships="maps[theme].relationships"
              :selected="maps[theme].selected"
              :can-undo="arranging[theme].canUndo"
              @select="(key) => (maps[theme].selected = key)"
              @moved="(items) => (maps[theme].items = items)"
              @arranged="arranging[theme].handleArranged"
              @undo="arranging[theme].undo"
              @link="(link) => linkOnMap(theme, link)"
            />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Relationship map, with its overview</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        From 13 items, and from 768px wide. Drag in the overview to move around. The button above
        the zoom closes it, for every map, and the browser remembers.
      </p>
      <KitThemed stack>
        <template #default="{ theme }">
          <div
            class="h-128 overflow-hidden rounded-lg border"
            :data-testid="`kit-map-large-${theme}`"
          >
            <LazyMapCanvas
              :items="kitLargeMapItems"
              :relationships="kitLargeMapRelationships"
              read-only
            />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Relationship map, for visitors</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        The same map, read only. What is hidden or private is missing, each character is a link to
        its page, and each event to its day on the calendar. The wheel scrolls the page.
      </p>
      <KitThemed stack>
        <template #default="{ theme }">
          <div
            class="h-128 overflow-hidden rounded-lg border"
            :data-testid="`kit-map-visitor-${theme}`"
          >
            <LazyMapCanvas
              :items="kitVisitorMapItems"
              :relationships="kitVisitorMapRelationships"
              read-only
            />
          </div>
        </template>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Portrait that opens a menu</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        On the calendar's page, next to an age and on the card of a birth, a birthday or a death.
        Its border turns to ink under the pointer and while the menu is open. The kit's calendar is
        read-only, so the menu shows the visitors' line, "See the character". Its GM gets "Edit the
        character" there.
      </p>
      <KitThemed>
        <div class="flex flex-wrap items-start gap-8" data-testid="kit-character-menus">
          <KitSpecimen v-for="{ state, label } in menuStates" :key="state" :state :label>
            <div class="flex items-start gap-4 p-1">
              <CalendarCharacterMenu :character="withPortrait!" />
              <CalendarCharacterMenu :character="withoutPortrait!" />
              <div class="w-18">
                <CalendarCharacterMenu :character="withPortrait!" variant="page" />
              </div>
            </div>
          </KitSpecimen>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2" data-testid="kit-list-sections">
      <h3 class="text-sm font-semibold">List with its button</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>ListSection</code>, for the lists of the dashboard and of a world: the title, an
        outline button on its right, then the cards. A link to the whole list sits beside the title,
        or under the cards when the section is narrower than 576px. An empty list has its button in
        the sheet instead.
      </p>
      <KitThemed>
        <div class="space-y-10">
          <ListSection title="Calendars">
            <template #action>
              <ListAddButton label="Add a calendar" />
            </template>
            <template #hint>{{ $t("entity.calendar.main.hint") }}</template>
            <ul class="grid gap-2 @xl:grid-cols-2">
              <li><CalendarPreviewCard :calendar="calendar" /></li>
              <li><CalendarPreviewCard :calendar="{ ...calendar, color: 'amber' }" /></li>
            </ul>
          </ListSection>
          <ListSection title="Personnages" :all="{ to: '#', label: 'Voir les 12 personnages' }">
            <template #action>
              <ListAddButton label="Nouveau personnage" />
            </template>
            <ul class="grid gap-2 @xl:grid-cols-2">
              <li><CharacterPreviewCard :character="withPortrait!" /></li>
              <li><CharacterPreviewCard :character="withoutPortrait!" /></li>
            </ul>
          </ListSection>
          <ListSection title="Calendars">
            <CardEmpty class="max-w-xl">
              <p>{{ $t("entity.calendar.empty") }}</p>
              <ListAddButton label="Add a calendar" />
            </CardEmpty>
          </ListSection>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Error (filled, then bare) and loading cards</h3>
      <KitThemed>
        <div class="grid gap-4 sm:grid-cols-3">
          <!-- Filled as the world page fills it -->
          <CardError>
            <template #title>{{ $t("error.default.title") }}</template>
            <template #content>{{ $t("entity.calendar.error.cannotFindAny") }}</template>
          </CardError>
          <CardLoading :line-nb="3" />
          <!-- Without its slots -->
          <CardError />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Empty list</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>CardEmpty</code>, as the explore page shows it when no calendar is shared: a sentence
        that says what to do next, the action under it, the foot ridge.
      </p>
      <KitThemed>
        <CardEmpty class="max-w-xl">
          <p>{{ $t("pages.explore.empty") }}</p>
          <UserDashboardLink />
        </CardEmpty>
      </KitThemed>
    </div>
  </KitSection>
</template>
