<script setup lang="ts">
import { PhPalette } from "@phosphor-icons/vue"
import { UiButton, UiToggleGroup, UiToggleGroupItem } from "#components"
import KitTokenEditor from "./components/KitTokenEditor.vue"
import { mirrorForcedStates } from "./forcedStates"
import { kitCalendar } from "./kitCalendar"
import { kitModeKey, kitModes, type KitMode } from "./mode"
import KitFoundations from "./sections/KitFoundations.vue"
import KitActions from "./sections/KitActions.vue"
import KitAdHoc from "./sections/KitAdHoc.vue"
import KitAppChrome from "./sections/KitAppChrome.vue"
import KitAppInputs from "./sections/KitAppInputs.vue"
import KitCalendar from "./sections/KitCalendar.vue"
import KitCards from "./sections/KitCards.vue"
import KitEvents from "./sections/KitEvents.vue"
import KitDisclosure from "./sections/KitDisclosure.vue"
import KitContainers from "./sections/KitContainers.vue"
import KitFeedback from "./sections/KitFeedback.vue"
import KitFields from "./sections/KitFields.vue"
import KitMotifs from "./sections/KitMotifs.vue"
import KitNavigation from "./sections/KitNavigation.vue"
import KitOverlays from "./sections/KitOverlays.vue"

useHead({ title: "Design kit" })

const sections = [
  { id: "foundations", title: "Foundations" },
  { id: "motifs", title: "Motifs" },
  { id: "actions", title: "Actions" },
  { id: "fields", title: "Fields" },
  { id: "disclosure", title: "Disclosure" },
  { id: "overlays", title: "Overlays" },
  { id: "navigation", title: "Navigation" },
  { id: "feedback", title: "Feedback" },
  { id: "containers", title: "Containers" },
  { id: "events", title: "Events" },
  { id: "calendar", title: "Calendar" },
  { id: "cards", title: "Cards" },
  { id: "chrome", title: "App chrome" },
  { id: "app-inputs", title: "App inputs" },
  { id: "ad-hoc", title: "Incoherences" }
]

const route = useRoute()
const router = useRouter()

const mode = computed<KitMode>({
  get: () => {
    const value = route.query.mode
    return kitModes.includes(value as KitMode) ? (value as KitMode) : "both"
  },
  set: (value) => router.replace({ query: { ...route.query, mode: value } })
})
provide(kitModeKey, mode)

const { locale, setLocale } = useI18n()

const isEditingTheme = ref(false)

// The app components below read the calendar store, as on a calendar's page
const { setActiveCalendar } = useCalendar()
setActiveCalendar(kitCalendar(locale.value as "en" | "fr"))
watch(locale, (value) => setActiveCalendar(kitCalendar(value as "en" | "fr")))

const colorMode = useColorMode()
const kitRoute = router.getRoutes().find((record) => record.name === "design-kit")

/**
 * Forces the page's colour mode without touching the user's stored preference. The colour mode
 * module forces the route's `meta.colorMode` after every navigation (this page's query changes
 * included), and stops forcing it on the next page.
 */
function applyMode(value: KitMode) {
  const colour = value === "dark" ? "dark" : "light"
  if (kitRoute) kitRoute.meta.colorMode = colour
  colorMode.forced = true
  // Typed read-only, but it is what the module itself sets when it forces a page's mode
  ;(colorMode as { value: string }).value = colour
  root.value?.setAttribute("data-kit-colour", colour)
}

const root = useTemplateRef<HTMLElement>("root")
let mirrored = 0
let observer: MutationObserver | undefined
let frame = 0

function mirror() {
  mirrored += mirrorForcedStates(document)
  root.value?.setAttribute("data-kit-mirrored", String(mirrored))
}

/** Stylesheets come and go: components that mount later, hot reload in development */
function mirrorSoon() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(mirror)
}

function watchStylesheetLoads(nodes: Iterable<Node>) {
  for (const node of nodes) {
    if (node instanceof HTMLLinkElement && node.rel === "stylesheet") {
      node.addEventListener("load", mirrorSoon, { once: true })
    }
  }
}

// Once hydrated: until then the colour mode module sets the mode it read from the storage
onNuxtReady(() => {
  applyMode(mode.value)
  watch(mode, applyMode)
})

onMounted(() => {
  mirror()
  observer = new MutationObserver((records) => {
    for (const record of records) watchStylesheetLoads(record.addedNodes)
    mirrorSoon()
  })
  observer.observe(document.head, { childList: true, subtree: true, characterData: true })
  import.meta.hot?.on("vite:afterUpdate", mirrorSoon)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
  import.meta.hot?.off("vite:afterUpdate", mirrorSoon)
})
</script>

<template>
  <div ref="root" data-testid="kit" class="min-h-screen bg-background text-foreground">
    <header
      data-testid="kit-topbar"
      class="sticky top-0 z-40 flex flex-wrap items-center gap-x-6 gap-y-2 border-b bg-background/95 px-4 py-2 backdrop-blur"
    >
      <h1 class="text-lg font-bold">Design kit</h1>

      <nav aria-label="Sections" class="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        <a
          v-for="section in sections"
          :key="section.id"
          :href="`#${section.id}`"
          class="text-muted-foreground hover:text-foreground hover:underline"
        >
          {{ section.title }}
        </a>
      </nav>

      <div class="ml-auto flex flex-wrap items-center gap-3">
        <UiButton
          size="sm"
          variant="outline"
          data-testid="kit-theme-button"
          :aria-expanded="isEditingTheme"
          @click="isEditingTheme = !isEditingTheme"
        >
          <PhPalette size="16" /> Theme
        </UiButton>
        <UiToggleGroup
          :model-value="mode"
          type="single"
          variant="outline"
          size="sm"
          aria-label="Colour mode"
          @update:model-value="(value) => value && (mode = value as KitMode)"
        >
          <UiToggleGroupItem
            v-for="item in kitModes"
            :key="item"
            :value="item"
            :data-testid="`kit-mode-${item}`"
            class="capitalize"
          >
            {{ item }}
          </UiToggleGroupItem>
        </UiToggleGroup>

        <UiToggleGroup
          :model-value="locale"
          type="single"
          variant="outline"
          size="sm"
          aria-label="Language"
          @update:model-value="(value) => value && setLocale(value as 'en' | 'fr')"
        >
          <UiToggleGroupItem value="en" data-testid="kit-locale-en">EN</UiToggleGroupItem>
          <UiToggleGroupItem value="fr" data-testid="kit-locale-fr">FR</UiToggleGroupItem>
        </UiToggleGroup>
      </div>
    </header>

    <main class="mx-auto max-w-[1600px] space-y-16 px-4 py-8">
      <KitFoundations />
      <KitMotifs />
      <KitActions />
      <KitFields />
      <KitDisclosure />
      <KitOverlays />
      <KitNavigation />
      <KitFeedback />
      <KitContainers />
      <KitEvents />
      <KitCalendar />
      <KitCards />
      <KitAppChrome />
      <KitAppInputs />
      <KitAdHoc />
    </main>

    <KitTokenEditor v-model:open="isEditingTheme" />
  </div>
</template>
