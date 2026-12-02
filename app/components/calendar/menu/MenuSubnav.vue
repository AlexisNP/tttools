<script lang="ts" setup>
import {
  PhCaretDoubleLeft,
  PhCaretDoubleRight,
  PhCaretLeft,
  PhCaretRight,
  PhLeaf
} from "@phosphor-icons/vue"

const { currentDate } = useCalendar()
const { currentSeason } = storeToRefs(useCalendar())

const { t } = useI18n()

interface DirectionLabels {
  pastFar: string
  pastNear: string
  futureNear: string
  futureFar: string
}

const {
  currentConfig,
  decrementViewMonth,
  incrementViewMonth,
  decrementViewYear,
  incrementViewYear
} = useCalendar()

/** The viewed month's season: only the month view has a single one */
const season = computed(() =>
  currentConfig.viewType === "month" ? (currentSeason.value?.name ?? null) : null
)
/** Its colour, on the leaf (and the phone's square) only: the box stays neutral */
const seasonColor = computed(() => (season.value ? (currentSeason.value?.color ?? null) : null))

const activeDirectionLabels: ComputedRef<DirectionLabels> = computed(() => {
  switch (currentConfig.viewType) {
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
        pastFar: t("entity.calendar.millenias.prevSingular"),
        pastNear: t("entity.calendar.centuries.prevSingular"),
        futureNear: t("entity.calendar.centuries.nextSingular"),
        futureFar: t("entity.calendar.millenias.nextSingular")
      }
  }
})

function toPastFar(): void {
  switch (currentConfig.viewType) {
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
  switch (currentConfig.viewType) {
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
  switch (currentConfig.viewType) {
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
  switch (currentConfig.viewType) {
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
</script>

<template>
  <div class="flex gap-2">
    <nav class="flex gap-2 items-end">
      <div>
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton
                variant="outline"
                size="icon-sm"
                class="rounded-t-sm rounded-b-none border-b-0"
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
                class="rounded-t-sm rounded-b-none border-b-0"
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
                class="rounded-t-sm rounded-b-none border-b-0"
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
                class="rounded-t-sm rounded-b-none border-b-0"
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
    </nav>
    <div class="flex gap-2 items-end">
      <div
        class="grid items-center w-fit px-3 md:px-4 py-2 bg-background border-border border-x border-t rounded-t-sm text-sm max-md:text-xs transition-colors"
      >
        <span>{{ currentDate.currentDateTitle }}</span>
        <!-- Phones have no room for the season's own box: it goes under the date -->
        <span v-if="season" class="mt-0.5 md:hidden" data-testid="current-season-inline">
          <!-- Its own span: .bgc sets a display that would beat md:hidden -->
          <span
            class="flex items-center text-[0.625rem] leading-tight"
            :class="seasonColor ? ['bgc before:w-2', `element-${seasonColor}`] : ''"
            data-testid="current-season-inline-text"
          >
            <span class="truncate opacity-75">
              {{ t("entity.calendar.seasons.current", { season }) }}
            </span>
          </span>
        </span>
      </div>
      <div
        v-if="season"
        class="max-md:hidden flex items-center gap-1.5 max-w-48 pl-3 pr-4 py-2 bg-background border-border border-x border-t rounded-t-sm text-sm transition-colors"
        :title="t('entity.calendar.seasons.current', { season })"
        data-testid="current-season"
      >
        <PhLeaf
          size="16"
          weight="fill"
          class="shrink-0"
          :class="seasonColor ? ['text-(--bg-color)', `element-${seasonColor}`] : 'opacity-60'"
          aria-hidden="true"
          data-testid="current-season-leaf"
        />
        <span class="sr-only">{{ t("entity.calendar.seasons.current", { season }) }}</span>
        <span class="truncate" aria-hidden="true">{{ season }}</span>
      </div>
    </div>
  </div>
</template>
