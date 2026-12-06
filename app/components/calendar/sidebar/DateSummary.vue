<script lang="ts" setup>
import type { RPGDate } from "@@/models/Date"
import { PhHourglassMedium, PhLeaf } from "@phosphor-icons/vue"

/**
 * What the sidebar says about a date: its full title (weekday, day, month, year in its era),
 * then its era by name, its season and the phase of each moon shown, when the calendar has them.
 * The tabs share it, so a date reads the same in each.
 */
const props = defineProps<{
  date: RPGDate
}>()

const { t } = useI18n()
const { getFormattedDateTitle, getEraYear, getSeason, getMoonPhases } = useCalendar()

const title = computed(() => getFormattedDateTitle(props.date, true))

/** The era the date is in, by name: the title only has its acronym */
const era = computed(() => getEraYear(props.date).span?.era)
const season = computed(() => getSeason(props.date))
const moons = computed(() => getMoonPhases(props.date))
const moonLabel = useMoonLabel()
</script>

<template>
  <div class="grid gap-2" data-testid="date-summary">
    <p class="text-lg font-bold leading-tight" data-testid="date-summary-title">{{ title }}</p>

    <ul v-if="era || season || moons.length" class="grid gap-1 text-sm">
      <li v-if="era" class="flex items-center gap-1.5" data-testid="date-summary-era">
        <PhHourglassMedium size="16" class="shrink-0 opacity-60" aria-hidden="true" />
        <span>
          {{ t("entity.calendar.eras.current", { eras: `${era.name} (${era.acronym})` }) }}
        </span>
      </li>
      <li v-if="season" class="flex items-center gap-1.5" data-testid="date-summary-season">
        <PhLeaf
          size="16"
          weight="fill"
          class="shrink-0"
          :class="season.color ? ['text-(--bg-color)', `element-${season.color}`] : 'opacity-60'"
          aria-hidden="true"
        />
        <span>{{ t("entity.calendar.seasons.current", { season: season.name }) }}</span>
      </li>
      <li
        v-for="(item, index) in moons"
        :key="`moon-${index}`"
        class="flex items-center gap-1.5"
        data-testid="date-summary-moon"
      >
        <CalendarMoon
          class="size-4"
          :phase="item.phase.index"
          :color="item.moon.color"
          :shadow-color="item.moon.shadowColor"
          :hidden="item.moon.hidden"
        />
        <span>{{ moonLabel(item) }}</span>
      </li>
    </ul>
  </div>
</template>
