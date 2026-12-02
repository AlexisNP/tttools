<script lang="ts" setup>
import { PhPlus, PhTrash } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { SEASON_MAX, seasonMonths } from "@@/models/Season"
import {
  isValidFormSeason,
  nextSeasonColor,
  seasonMonthIndex,
  type FormSeason
} from "~/utils/seasonForm"

/**
 * A calendar's seasons: a name, the month each one starts with and an optional colour. A season lasts until the
 * next one starts, past the end of the year if need be; a preview lists each season's months.
 * Each season is an accordion item: its name in the header, its options inside.
 * The form keeps the seasons on its months when months are removed (useSeasonsFollowMonths).
 */
const seasons = defineModel<FormSeason[]>({ required: true })

const props = defineProps<{
  /** The calendar's months, in calendar order (the "Months of the year" tab's list) */
  months: CalendarMonth[]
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

/** At most 12 seasons, each starting with a different month */
const isFull = computed(() => seasons.value.length >= Math.min(SEASON_MAX, props.months.length))

/** The new season's name, typed above the list */
const newName = ref("")
const newNameInput = useTemplateRef<{ $el: HTMLInputElement }>("newNameInput")
const canAdd = computed(() => !isFull.value && !!newName.value.trim())

/**
 * Adds a season on the first month that does not start one yet, in the next unused colour,
 * open to pick its month
 */
function addSeason() {
  const month = props.months.find((m, index) =>
    seasons.value.every((season) => seasonMonthIndex(season, props.months) !== index)
  )
  if (!month || !canAdd.value) return

  const season = { name: newName.value.trim(), month, color: nextSeasonColor(seasons.value) }
  seasons.value.push(season)
  openItems.value.push(keyOf(season))
  newName.value = ""
  newNameInput.value?.$el.focus()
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
      color: season.color,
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
          <UiLabel :for="`${keyOf(season)}-month`">
            {{ t("entity.calendar.seasons.startsWith") }}
          </UiLabel>
          <UiSelect
            :model-value="monthValue(season)"
            @update:model-value="(value) => setMonth(season, value)"
          >
            <UiSelectTrigger
              :id="`${keyOf(season)}-month`"
              class="h-9"
              :class="cn({ 'border-destructive': hasSameMonth(index) })"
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
        <li
          v-for="(item, index) in preview"
          :key="`preview-${index}`"
          :class="cn({ [`bgc element-${item.color}`]: item.color })"
        >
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
