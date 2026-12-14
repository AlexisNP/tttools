<script lang="ts" setup>
import {
  PhArrowRight,
  PhCaretDoubleLeft,
  PhCaretDoubleRight,
  PhCaretLeft,
  PhCaretLineLeft,
  PhCaretLineRight,
  PhCaretRight,
  PhLeaf
} from "@phosphor-icons/vue"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const { currentDate } = useCalendar()
const { currentConfig, currentSeason, currentSeasonStarts, currentEraYears } =
  storeToRefs(useCalendar())

const { t } = useI18n()
const { toast } = useToast()

interface DirectionLabels {
  pastFar: string
  pastNear: string
  futureNear: string
  futureFar: string
}

const {
  decrementViewMonth,
  incrementViewMonth,
  decrementViewYear,
  incrementViewYear,
  findEventOutsideView,
  jumpToDate
} = useCalendar()

/**
 * The viewed month's seasons, only in the month view: the one it starts in, then any starting
 * later in the month, with their start day
 */
const seasons = computed(() => {
  if (currentConfig.value.viewType !== "month" || !currentSeason.value) return []
  return [
    { season: currentSeason.value, day: 1 },
    ...currentSeasonStarts.value.filter(({ day }) => day > 1)
  ]
})
/** Their names, as one line: "Hiver → Printemps" */
const season = computed(() =>
  seasons.value.length ? seasons.value.map(({ season }) => season.name).join(" → ") : null
)
/** "Season: Hiver, then Printemps from day 21" */
const seasonLabel = computed(() =>
  seasons.value
    .map(({ season, day }, index) =>
      index
        ? t("entity.calendar.seasons.then", { season: season.name, day })
        : t("entity.calendar.seasons.current", { season: season.name })
    )
    .join(", ")
)
/**
 * The eras the viewed period shows, by name, as the title only shows their acronyms: "Era: Âge
 * des Lunes (AL) → Nouvel Âge (AN)". None when the period is outside every era.
 */
const eraLabel = computed(() => {
  const years = currentEraYears.value
  if (!years.some(({ span }) => span)) return null
  const eras = years
    .map(({ span }) =>
      span ? `${span.era.name} (${span.era.acronym})` : t("entity.calendar.eras.none")
    )
    .join(" → ")
  return t("entity.calendar.eras.current", { eras })
})

/** The colour of the season the month starts in, on the phone's square */
const seasonColor = computed(() => seasons.value[0]?.season.color ?? null)

const activeDirectionLabels: ComputedRef<DirectionLabels> = computed(() => {
  switch (currentConfig.value.viewType) {
    case "month":
      return {
        pastFar: t("entity.calendar.years.prevSingular"),
        pastNear: t("entity.calendar.months.prevSingular"),
        futureNear: t("entity.calendar.months.nextSingular"),
        futureFar: t("entity.calendar.years.nextSingular")
      }

    case "year":
      return {
        pastFar: t("entity.calendar.decades.prevSingular"),
        pastNear: t("entity.calendar.years.prevSingular"),
        futureNear: t("entity.calendar.years.nextSingular"),
        futureFar: t("entity.calendar.decades.nextSingular")
      }

    case "decade":
      return {
        pastFar: t("entity.calendar.centuries.prevSingular"),
        pastNear: t("entity.calendar.decades.prevSingular"),
        futureNear: t("entity.calendar.decades.nextSingular"),
        futureFar: t("entity.calendar.centuries.nextSingular")
      }

    case "century":
    default:
      return {
        pastFar: t("entity.calendar.millennia.prevSingular"),
        pastNear: t("entity.calendar.centuries.prevSingular"),
        futureNear: t("entity.calendar.centuries.nextSingular"),
        futureFar: t("entity.calendar.millennia.nextSingular")
      }
  }
})

function toPastFar(): void {
  switch (currentConfig.value.viewType) {
    case "month":
      decrementViewYear()
      break

    case "year":
      decrementViewYear(10)
      break

    case "decade":
      decrementViewYear(100)
      break

    case "century":
    default:
      decrementViewYear(1000)
      break
  }
}

function toPastNear(): void {
  switch (currentConfig.value.viewType) {
    case "month":
      decrementViewMonth()
      break

    case "year":
      decrementViewYear()
      break

    case "decade":
      decrementViewYear(10)
      break

    case "century":
    default:
      decrementViewYear(100)
      break
  }
}

function toFutureNear(): void {
  switch (currentConfig.value.viewType) {
    case "month":
      incrementViewMonth()
      break

    case "year":
      incrementViewYear()
      break

    case "decade":
      incrementViewYear(10)
      break

    case "century":
    default:
      incrementViewYear(100)
      break
  }
}

function toFutureFar(): void {
  switch (currentConfig.value.viewType) {
    case "month":
      incrementViewYear()
      break

    case "year":
      incrementViewYear(10)
      break

    case "decade":
      incrementViewYear(100)
      break

    case "century":
    default:
      incrementViewYear(1000)
      break
  }
}

/**
 * Jumps to the nearest event outside the view, in `direction` (see `findEventOutsideView`).
 * Worked out on click only, rather than to disable the button, so that moving the view costs
 * nothing more; a toast says when there is none.
 */
function toEvent(direction: "next" | "prev"): void {
  const found = findEventOutsideView(direction)
  if (!found) {
    toast({
      title: t(
        direction === "next"
          ? "entity.calendar.event.noNextEvent"
          : "entity.calendar.event.noPrevEvent"
      ),
      duration: ToastLifetime.SHORT
    })
    return
  }
  jumpToDate(found.targetDate)
}
</script>

<template>
  <div class="flex gap-2">
    <!-- The event buttons go around the period ones: they move by as much as it takes to reach an event -->
    <nav class="flex gap-1 md:gap-2 items-end">
      <div>
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                variant="outline"
                size="icon-sm"
                class="rounded-t-sm rounded-b-none border-b-0 max-md:size-8"
                :aria-label="t('entity.calendar.event.prevEvent')"
                data-testid="subnav-prev-event"
                @click="toEvent('prev')"
              >
                <PhCaretLineLeft size="16" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>{{ t("entity.calendar.event.prevEvent") }}</p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
      <div>
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                variant="outline"
                size="icon-sm"
                class="rounded-t-sm rounded-b-none border-b-0 max-md:size-8"
                :aria-label="activeDirectionLabels.pastFar"
                data-testid="subnav-past-far"
                @click="toPastFar()"
              >
                <PhCaretDoubleLeft size="16" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>{{ activeDirectionLabels.pastFar }}</p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
      <div>
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                variant="outline"
                size="icon-sm"
                class="rounded-t-sm rounded-b-none border-b-0 max-md:size-8"
                :aria-label="activeDirectionLabels.pastNear"
                data-testid="subnav-past-near"
                @click="toPastNear()"
              >
                <PhCaretLeft size="16" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>{{ activeDirectionLabels.pastNear }}</p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
      <div>
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                variant="outline"
                size="icon-sm"
                class="rounded-t-sm rounded-b-none border-b-0 max-md:size-8"
                :aria-label="activeDirectionLabels.futureNear"
                data-testid="subnav-future-near"
                @click="toFutureNear()"
              >
                <PhCaretRight size="16" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>{{ activeDirectionLabels.futureNear }}</p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
      <div>
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                variant="outline"
                size="icon-sm"
                class="rounded-t-sm rounded-b-none border-b-0 max-md:size-8"
                :aria-label="activeDirectionLabels.futureFar"
                data-testid="subnav-future-far"
                @click="toFutureFar()"
              >
                <PhCaretDoubleRight size="16" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>{{ activeDirectionLabels.futureFar }}</p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
      <div>
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                variant="outline"
                size="icon-sm"
                class="rounded-t-sm rounded-b-none border-b-0 max-md:size-8"
                :aria-label="t('entity.calendar.event.nextEvent')"
                data-testid="subnav-next-event"
                @click="toEvent('next')"
              >
                <PhCaretLineRight size="16" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>{{ t("entity.calendar.event.nextEvent") }}</p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
    </nav>
    <div class="flex gap-2 items-end">
      <div
        class="grid items-center w-fit px-3 md:px-4 py-2 bg-background border-border border-x border-t rounded-t-sm text-sm max-md:text-xs transition-colors"
      >
        <span data-testid="subnav-date" :title="eraLabel ?? undefined">
          {{ currentDate.currentDateTitle }}
        </span>
        <span v-if="eraLabel" class="sr-only" data-testid="subnav-eras">{{ eraLabel }}</span>
        <!-- Phones have no room for the season's own box: it goes under the date -->
        <span v-if="season" class="mt-0.5 md:hidden" data-testid="current-season-inline">
          <!-- Its own span: .bgc sets a display that would beat md:hidden -->
          <span
            class="flex items-center text-[0.625rem] leading-tight"
            :class="seasonColor ? ['bgc before:w-2', `element-${seasonColor}`] : ''"
            data-testid="current-season-inline-text"
          >
            <span class="truncate opacity-75" :title="seasonLabel">
              {{ t("entity.calendar.seasons.current", { season }) }}
            </span>
          </span>
        </span>
      </div>
      <div
        v-if="season"
        class="max-md:hidden flex items-center gap-1.5 max-w-80 pl-3 pr-4 py-2 bg-background border-border border-x border-t rounded-t-sm text-sm transition-colors"
        :title="seasonLabel"
        data-testid="current-season"
      >
        <span class="sr-only">{{ seasonLabel }}</span>
        <template v-for="({ season: shown }, index) in seasons" :key="index">
          <PhArrowRight
            v-if="index"
            size="12"
            class="shrink-0 opacity-60"
            aria-hidden="true"
            data-testid="current-season-arrow"
          />
          <PhLeaf
            size="16"
            weight="fill"
            class="shrink-0"
            :class="shown.color ? ['text-(--bg-color)', `element-${shown.color}`] : 'opacity-60'"
            aria-hidden="true"
            data-testid="current-season-leaf"
          />
          <span class="truncate" aria-hidden="true">{{ shown.name }}</span>
        </template>
      </div>
    </div>
  </div>
</template>
