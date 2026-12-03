<script lang="ts" setup>
import { PhPlus, PhTrash } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { longestMonthDays, type LeapRule } from "@@/models/LeapRule"
import { SEASON_MAX, compareSeasonStarts, seasonEnd } from "@@/models/Season"
import {
  firstFreeStart,
  formSeasonIssues,
  formSeasonStart,
  isValidFormSeason,
  nextSeasonColor,
  type FormSeason
} from "~/utils/seasonForm"

/**
 * A calendar's seasons: a name, the day of a month each one starts on and an optional colour.
 * A season lasts until the next one starts, past the end of the year if need be; a preview
 * gives each season's dates. Each season is an accordion item: its name in the header, its
 * options inside. The form keeps the seasons on its months when months are removed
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
const id = useId()

/**
 * A stable key per season (its index changes when one before it goes), for the list and the
 * accordion's open items
 */
const keys = new WeakMap<FormSeason, string>()
let lastKey = 0
function keyOf(season: FormSeason): string {
  const raw = toRaw(season)
  if (!keys.has(raw)) keys.set(raw, `${id}-season-${lastKey++}`)
  return keys.get(raw)!
}

/** Keys of the open items */
const openItems = ref<string[]>([])

/** The most days each month gets, leap days included */
const longestDays = computed(() => longestMonthDays(props.months, props.leapRules ?? []))

/** Where each season starts: its month's index (-1 once removed) and day */
const starts = computed(() => seasons.value.map((season) => formSeasonStart(season, props.months)))

/** At most 12 seasons */
const isFull = computed(() => seasons.value.length >= SEASON_MAX)

/** The new season's name, typed above the list */
const newName = ref("")
const newNameInput = useTemplateRef<{ $el: HTMLInputElement }>("newNameInput")
const canAdd = computed(() => !isFull.value && !!newName.value.trim())

/**
 * Adds a season on day 1 of the first month that no season starts on, in the next unused
 * colour, open to pick its start
 */
function addSeason() {
  const start = firstFreeStart(seasons.value, props.months)
  if (!start || !canAdd.value) return

  const season = {
    name: newName.value.trim(),
    ...start,
    color: nextSeasonColor(seasons.value)
  }
  seasons.value.push(season)
  openItems.value.push(keyOf(season))
  newName.value = ""
  newNameInput.value?.$el.focus()
}

function removeSeason(index: number) {
  seasons.value.splice(index, 1)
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
    <p class="text-sm text-muted-foreground">
      {{ t("entity.calendar.seasons.description") }}
    </p>

    <div class="grid gap-2">
      <UiLabel :for="`${id}-new-season-name`" class="font-bold">
        {{ t("entity.calendar.seasons.newLabel") }}
      </UiLabel>
      <div class="flex gap-2">
        <UiInput
          :id="`${id}-new-season-name`"
          ref="newNameInput"
          v-model="newName"
          type="text"
          maxlength="64"
          :placeholder="t('entity.calendar.seasons.namePlaceholder')"
          data-testid="new-season-name"
          @keydown.enter.prevent="addSeason"
        />
        <UiButton
          type="button"
          size="icon"
          class="shrink-0"
          :disabled="!canAdd"
          :aria-label="t('entity.calendar.seasons.add')"
          data-testid="add-season"
          @click="addSeason"
        >
          <PhPlus size="18" weight="bold" />
        </UiButton>
      </div>
      <p v-if="isFull && months.length" class="text-sm text-muted-foreground">
        {{ t("entity.calendar.seasons.full", { max: SEASON_MAX }) }}
      </p>
    </div>

    <UiAccordion
      v-if="seasons.length"
      v-model="openItems"
      type="multiple"
      class="rounded-md border border-border divide-y divide-border"
      data-testid="seasons"
    >
      <UiAccordionItem
        v-for="(season, index) in seasons"
        :key="keyOf(season)"
        :value="keyOf(season)"
        class="p-2"
        data-testid="season"
      >
        <UiAccordionHeader>
          <UiAccordionTrigger data-testid="season-toggle">
            <span class="sr-only">
              {{
                t("entity.calendar.seasons.toggle", {
                  season: season.name.trim() || t("entity.calendar.seasons.unnamed")
                })
              }}
            </span>
          </UiAccordionTrigger>
          <UiInput
            v-model="season.name"
            type="text"
            maxlength="64"
            class="h-9"
            :class="cn({ 'border-destructive': !isValidFormSeason(season) })"
            :placeholder="t('entity.calendar.seasons.namePlaceholder')"
            :aria-label="t('entity.calendar.seasons.name')"
            data-testid="season-name"
          />
          <UiButton
            type="button"
            variant="destructive"
            size="icon"
            class="size-9 shrink-0"
            :aria-label="t('entity.calendar.seasons.deleteOne')"
            @click="removeSeason(index)"
          >
            <PhTrash size="18" />
          </UiButton>
        </UiAccordionHeader>

        <UiAccordionContent
          class="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 pt-3 pb-1 pl-10 pr-11"
        >
          <UiLabel :for="`${keyOf(season)}-start`">
            {{ t("entity.calendar.seasons.startsOn") }}
          </UiLabel>
          <CalendarInputSeasonStart
            :id="`${keyOf(season)}-start`"
            v-model:month="season.month"
            v-model:day="season.day"
            :months
            :longest-days="longestDays"
            :taken="takenBy(index)"
            :invalid="invalidStarts.has(index)"
          />

          <UiLabel :for="`${keyOf(season)}-color`">
            {{ t("ui.colors.label") }}
          </UiLabel>
          <InputColor
            :id="`${keyOf(season)}-color`"
            v-model="season.color"
            theme="subtle"
            clearable
          />
        </UiAccordionContent>
      </UiAccordionItem>
    </UiAccordion>

    <p v-else class="text-center italic opacity-50">
      {{ t("entity.calendar.seasons.none") }}
    </p>

    <p v-if="hasInvalidName" class="text-sm text-destructive" data-testid="seasons-invalid-name">
      {{ t("entity.calendar.seasons.invalidName") }}
    </p>
    <p
      v-for="date in sharedDays"
      :key="`same-day-${date}`"
      class="text-sm text-destructive"
      data-testid="seasons-same-day"
    >
      {{ t("entity.calendar.seasons.sameDay", { date }) }}
    </p>
    <p
      v-for="(item, index) in daysOutOfMonth"
      :key="`out-of-month-${index}`"
      class="text-sm text-destructive"
      data-testid="seasons-day-out-of-month"
    >
      {{ t("entity.calendar.seasons.dayOutOfMonth", item) }}
    </p>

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
