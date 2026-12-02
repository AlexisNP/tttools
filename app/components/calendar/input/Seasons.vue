<script lang="ts" setup>
import { PhPlus, PhTrash } from "@phosphor-icons/vue"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { SEASON_MAX, seasonMonths } from "@@/models/Season"
import {
  followRemovedMonths,
  isValidFormSeason,
  seasonMonthIndex,
  type FormSeason
} from "~/utils/seasonForm"

/**
 * A calendar's seasons: a name and the month each one starts with. A season lasts until the
 * next one starts, past the end of the year if need be; a preview lists each season's months.
 */
const seasons = defineModel<FormSeason[]>({ required: true })

const props = defineProps<{
  /** The calendar's months, in calendar order (the "Months of the year" tab's list) */
  months: CalendarMonth[]
}>()

const { t } = useI18n()
const id = useId()

// A removed month hands its seasons over to their next month (or takes them with it)
watch(
  () => [...props.months],
  (months, oldMonths) => {
    if (seasons.value.some((season) => seasonMonthIndex(season, months) < 0)) {
      seasons.value = followRemovedMonths(seasons.value, oldMonths, months)
    }
  }
)

/** At most 12 seasons, each starting with a different month */
const isFull = computed(() => seasons.value.length >= Math.min(SEASON_MAX, props.months.length))

const list = useTemplateRef<HTMLUListElement>("list")

async function addSeason() {
  // The first month that does not start a season yet
  const month = props.months.find((m, index) =>
    seasons.value.every((season) => seasonMonthIndex(season, props.months) !== index)
  )
  if (!month || isFull.value) return

  seasons.value.push({ name: "", month })
  await nextTick()
  list.value
    ?.querySelector<HTMLInputElement>(`input[name="season-name-${seasons.value.length - 1}"]`)
    ?.focus()
}

function removeSeason(index: number) {
  seasons.value.splice(index, 1)
}

/** Index in the list of each season's first month */
const startIndexes = computed(() =>
  seasons.value.map((season) => seasonMonthIndex(season, props.months))
)

/** Whether `index` (in the seasons) starts with the same month as another season */
function hasSameMonth(index: number): boolean {
  return startIndexes.value.some(
    (month, other) => other !== index && month === startIndexes.value[index]
  )
}

/** Names of the months starting several seasons */
const sharedMonths = computed(() => {
  const shared = new Set(
    startIndexes.value.filter((month, index) => month >= 0 && hasSameMonth(index))
  )
  return [...shared].map((month) => props.months[month]?.name ?? "")
})

const hasInvalidName = computed(() => !seasons.value.every(isValidFormSeason))

/** Each season's months, in the order the seasons start (once they all start differently) */
const preview = computed(() => {
  if (!seasons.value.length || sharedMonths.value.length) return []
  const starts = startIndexes.value.map((month) => ({ month }))

  return seasons.value
    .map((season, index) => ({ season, start: startIndexes.value[index]! }))
    .filter(({ start }) => start >= 0)
    .toSorted((a, b) => a.start - b.start)
    .map(({ season, start }) => ({
      name: season.name.trim() || t("entity.calendar.seasons.unnamed"),
      months: seasonMonths({ month: start }, starts, props.months.length).map(
        (month) => props.months[month]?.name ?? ""
      )
    }))
})

/** The month select works with strings: a season's first month as its index in the list */
function monthValue(season: FormSeason): string {
  return String(seasonMonthIndex(season, props.months))
}
function setMonth(season: FormSeason, value: unknown) {
  const month = props.months[Number(value)]
  if (month) season.month = month
}
</script>

<template>
  <div class="grid gap-4">
    <p class="text-sm text-muted-foreground">
      {{ t("entity.calendar.seasons.description") }}
    </p>

    <ul ref="list" class="grid gap-2" data-testid="seasons">
      <li
        v-for="(season, index) in seasons"
        :key="`season-${index}`"
        class="flex flex-wrap items-center gap-2 rounded-md bg-slate-200 text-slate-900 p-2"
        :class="{ 'ring-2 ring-red-600': !isValidFormSeason(season) || hasSameMonth(index) }"
        data-testid="season"
      >
        <UiInput
          v-model="season.name"
          type="text"
          :name="`season-name-${index}`"
          maxlength="64"
          class="h-8 flex-1 min-w-32 bg-transparent"
          :placeholder="t('entity.calendar.seasons.namePlaceholder')"
          :aria-label="t('entity.calendar.seasons.name')"
          data-testid="season-name"
        />

        <span class="text-sm">{{ t("entity.calendar.seasons.startsWith") }}</span>
        <UiSelect
          :model-value="monthValue(season)"
          @update:model-value="(value) => setMonth(season, value)"
        >
          <UiSelectTrigger
            class="h-8 w-auto min-w-32 bg-transparent"
            :aria-label="t('entity.calendar.seasons.month')"
            data-testid="season-month"
          >
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem
              v-for="(month, monthIndex) in months"
              :key="`${id}-month-${monthIndex}`"
              :value="String(monthIndex)"
            >
              {{ month.name }}
            </UiSelectItem>
          </UiSelectContent>
        </UiSelect>

        <UiButton
          type="button"
          variant="ghost"
          size="icon"
          class="rounded-full size-8 shrink-0"
          :aria-label="t('entity.calendar.seasons.deleteOne')"
          @click="removeSeason(index)"
        >
          <PhTrash size="17" />
        </UiButton>
      </li>
    </ul>

    <p v-if="!seasons.length" class="text-center italic opacity-50">
      {{ t("entity.calendar.seasons.none") }}
    </p>

    <div>
      <UiButton
        type="button"
        variant="secondary"
        size="sm"
        :disabled="isFull"
        data-testid="add-season"
        @click="addSeason"
      >
        <PhPlus size="16" />
        {{ t("entity.calendar.seasons.add") }}
      </UiButton>
    </div>

    <p v-if="isFull && months.length" class="text-sm text-muted-foreground">
      {{ t("entity.calendar.seasons.full", { max: SEASON_MAX }) }}
    </p>
    <p v-if="hasInvalidName" class="text-sm text-destructive" data-testid="seasons-invalid-name">
      {{ t("entity.calendar.seasons.invalidName") }}
    </p>
    <p
      v-for="name in sharedMonths"
      :key="`same-month-${name}`"
      class="text-sm text-destructive"
      data-testid="seasons-same-month"
    >
      {{ t("entity.calendar.seasons.sameMonth", { month: name }) }}
    </p>

    <div
      v-if="preview.length"
      class="grid gap-1 rounded-md border border-border p-3 text-sm"
      data-testid="seasons-preview"
    >
      <p class="font-semibold">{{ t("entity.calendar.seasons.previewTitle") }}</p>
      <ul class="grid gap-1">
        <li v-for="(item, index) in preview" :key="`preview-${index}`">
          {{
            t("entity.calendar.seasons.previewSeason", {
              name: item.name,
              months: item.months.join(", ")
            })
          }}
        </li>
      </ul>
    </div>
  </div>
</template>
