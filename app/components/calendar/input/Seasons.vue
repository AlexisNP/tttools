<script lang="ts" setup>
import { cn } from "@/lib/utils"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { longestMonthDays, type LeapRule } from "@@/models/LeapRule"
import { SEASON_MAX, SEASON_NAME_MAX, compareSeasonStarts, seasonEnd } from "@@/models/Season"
import {
  firstFreeStart,
  formSeasonIssues,
  formSeasonStart,
  isValidFormSeason,
  nextSeasonColor,
  type FormSeason
} from "~/utils/calendar/seasonForm"

/**
 * A calendar's seasons: a name, the day of a month each one starts on and an optional colour.
 * A season lasts until the next one starts, past the end of the year if need be; a preview
 * gives each season's dates. The form keeps the seasons on its months when months are removed
 * (useSeasonsFollowMonths).
 */
const seasons = defineModel<FormSeason[]>({ required: true })

const props = defineProps<{
  /** The calendar's months, in calendar order (the "Months of the year" tab's list) */
  months: CalendarMonth[]
  /** The form's leap rules, months by index: start days may be leap days */
  leapRules?: LeapRule[]
}>()

const { t } = useI18n()
const errorsId = useId()

/** The most days each month gets, leap days included */
const longestDays = computed(() => longestMonthDays(props.months, props.leapRules ?? []))

/** Where each season starts: its month's index (-1 once removed) and day */
const starts = computed(() => seasons.value.map((season) => formSeasonStart(season, props.months)))

/** A season on day 1 of the first month no season starts on, in the next unused colour */
function newSeason(name: string): FormSeason | undefined {
  const start = firstFreeStart(seasons.value, props.months)
  if (!start) return undefined
  return { name, ...start, color: nextSeasonColor(seasons.value) }
}

const issues = computed(() => formSeasonIssues(seasons.value, props.months, props.leapRules))
/** Indexes of the seasons whose start is wrong */
const invalidStarts = computed(() => new Set(issues.value.map((issue) => issue.season)))

/** "21 Jalen" */
function dateLabel(start: { month: number; day?: number }): string {
  return `${start.day ?? 1} ${props.months[start.month]?.name ?? ""}`
}

/** The days several seasons start on, as "21 Jalen" */
const sharedDays = computed(() => {
  const shared = issues.value
    .filter((issue) => issue.code === "same_day")
    .map((issue) => dateLabel(starts.value[issue.season]!))
  return [...new Set(shared)]
})

/** Seasons starting past the end of their month: name, day, month and its most days */
const daysOutOfMonth = computed(() =>
  issues.value
    .filter((issue) => issue.code === "day_out_of_month")
    .map((issue) => {
      const start = starts.value[issue.season]!
      return {
        season: seasonName(seasons.value[issue.season]!),
        day: start.day,
        month: props.months[start.month]?.name ?? "",
        days: longestDays.value[start.month] ?? 0
      }
    })
)

const isInvalidName = (season: FormSeason) => !isValidFormSeason(season)
const hasInvalidName = computed(() => !seasons.value.every(isValidFormSeason))

function seasonName(season: FormSeason): string {
  return season.name.trim() || t("entity.calendar.seasons.unnamed")
}

/**
 * Each season's first and last day in a year without leap days, in the order they start
 * (once they all start on days that exist)
 */
const preview = computed(() => {
  if (!seasons.value.length || issues.value.length) return []
  const monthDays = props.months.map((month) => month.days)

  return seasons.value
    .map((season, index) => ({ season, start: starts.value[index]! }))
    .toSorted((a, b) => compareSeasonStarts(a.start, b.start))
    .map(({ season, start }) => {
      const end = seasonEnd(start, starts.value, monthDays)
      return {
        color: season.color,
        name: seasonName(season),
        start: dateLabel(start),
        end: end ? dateLabel(end) : ""
      }
    })
})

/** Where the other seasons start, for a season's picker to leave out */
function takenBy(index: number) {
  return seasons.value.flatMap((season, other) =>
    other === index || starts.value[other]!.month < 0
      ? []
      : [{ ...starts.value[other]!, name: seasonName(season) }]
  )
}
</script>

<template>
  <div class="grid gap-4">
    <CalendarInputAccordionList
      v-model="seasons"
      kind="season"
      i18n-prefix="entity.calendar.seasons"
      :max="SEASON_MAX"
      :name-max="SEASON_NAME_MAX"
      :create="newSeason"
      :name-invalid="isInvalidName"
      :errors-id="errorsId"
    >
      <template #mark="{ item: season }">
        <span
          class="bgc shrink-0 before:mr-0!"
          :class="`element-${season.color ?? 'none'}`"
          aria-hidden="true"
          data-testid="season-mark"
        />
      </template>
      <template #default="{ item: season, index, id }">
        <UiLabel :for="`${id}-start`">
          {{ t("entity.calendar.seasons.startsOn") }}
        </UiLabel>
        <CalendarInputSeasonStart
          :id="`${id}-start`"
          v-model:month="season.month"
          v-model:day="season.day"
          :months
          :longest-days="longestDays"
          :taken="takenBy(index)"
          :invalid="invalidStarts.has(index)"
        />

        <UiLabel :for="`${id}-color`">
          {{ t("ui.colors.label") }}
        </UiLabel>
        <InputColor :id="`${id}-color`" v-model="season.color" theme="subtle" clearable />
      </template>
    </CalendarInputAccordionList>

    <!-- Every wrong name points here: the messages say which rule it breaks -->
    <div :id="errorsId" class="grid gap-2 empty:hidden">
      <FieldError v-if="hasInvalidName" data-testid="seasons-invalid-name">
        {{ t("entity.calendar.seasons.invalidName", { max: SEASON_NAME_MAX }) }}
      </FieldError>
      <FieldError
        v-for="date in sharedDays"
        :key="`same-day-${date}`"
        data-testid="seasons-same-day"
      >
        {{ t("entity.calendar.seasons.sameDay", { date }) }}
      </FieldError>
      <FieldError
        v-for="(item, index) in daysOutOfMonth"
        :key="`out-of-month-${index}`"
        data-testid="seasons-day-out-of-month"
      >
        {{ t("entity.calendar.seasons.dayOutOfMonth", item) }}
      </FieldError>
    </div>

    <div
      v-if="preview.length"
      class="grid gap-1 rounded-md border border-border p-3 text-sm"
      data-testid="seasons-preview"
    >
      <p class="font-semibold">{{ t("entity.calendar.seasons.previewTitle") }}</p>
      <ul class="grid gap-1">
        <li
          v-for="(item, index) in preview"
          :key="`preview-${index}`"
          :class="cn({ [`bgc element-${item.color}`]: item.color })"
        >
          {{
            t("entity.calendar.seasons.previewSeason", {
              name: item.name,
              start: item.start,
              end: item.end
            })
          }}
        </li>
      </ul>
    </div>
  </div>
</template>
