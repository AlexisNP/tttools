<script lang="ts" setup>
import { PhTag } from "@phosphor-icons/vue"
import { EVENT_CATEGORIES_MAX, type CalendarEvent } from "@@/models/CalendarEvent"
import {
  eventCategories,
  hasPrivateCategory,
  isSecretCategory,
  sortCategories,
  type LinkedCategory
} from "@@/models/Category"

const event = defineModel<CalendarEvent>({ required: true })

const id = useId()
const { categories } = storeToRefs(useCalendar())
const privateCategoriesText = usePrivateCategoriesText()

const choices = computed(() => sortCategories(categories.value))
const linked = computed(() => eventCategories(event.value))
const shown = computed(() =>
  sortCategories(linked.value.filter((category) => !isSecretCategory(category)))
)

const idsOf = (list: LinkedCategory[]) => list.flatMap((category) => category.id ?? [])
const categoryIds = computed({
  get: () => idsOf(linked.value),
  set: (ids) => link(ids, secretIds.value)
})
const secretIds = computed({
  get: () => idsOf(linked.value.filter(isSecretCategory)),
  set: (ids) => link(categoryIds.value, ids)
})
const colourId = computed({
  get: () => String(event.value.category?.id),
  set: (value) => link(categoryIds.value, secretIds.value, Number(value))
})

function link(ids: number[], secrets: number[], mainId = event.value.category?.id) {
  const chosen = choices.value.flatMap((category): LinkedCategory[] => {
    if (!category.id || !ids.includes(category.id)) return []
    return [{ ...category, ...(secrets.includes(category.id) && { secret: true }) }]
  })
  const candidates = chosen.filter((category) => !isSecretCategory(category))
  const main = candidates.find((category) => category.id === mainId) ?? candidates[0] ?? null

  event.value.category = main
  event.value.secondaryCategories = chosen.filter((category) => category !== main)
}
</script>

<template>
  <div v-if="choices.length" class="flex items-start gap-4">
    <PhTag size="18" weight="fill" class="mt-2.25 shrink-0" />

    <div class="grid min-w-0 flex-1 grid-cols-1 gap-2">
      <CategoryPicker
        v-model="categoryIds"
        v-model:secret-ids="secretIds"
        kind="event"
        :categories="choices"
        :max="EVENT_CATEGORIES_MAX"
        :full-text="$t('entity.calendar.event.fullCategories', { max: EVENT_CATEGORIES_MAX })"
        :aria-label="$t('entity.category.namePlural')"
        :aria-describedby="linked.length ? `${id}-help` : undefined"
      />
      <p v-if="linked.length" :id="`${id}-help`" class="text-caption text-muted-foreground">
        {{ $t("entity.calendar.event.categoriesHelp") }}
      </p>

      <div v-if="shown.length > 1" class="flex items-center gap-3">
        <UiLabel :for="`${id}-colour`">{{ $t("entity.calendar.event.colour") }}</UiLabel>
        <UiSelect v-model="colourId">
          <UiSelectTrigger
            :id="`${id}-colour`"
            class="w-64 max-w-full min-w-0"
            data-testid="event-colour"
          >
            <span
              class="bgc min-w-0 before:shrink-0"
              :class="`element-${event.category?.color ?? 'none'}`"
            >
              <span class="truncate">{{ capitalize(event.category?.name ?? "") }}</span>
            </span>
          </UiSelectTrigger>
          <UiSelectContent position="popper" class="w-(--reka-select-trigger-width)">
            <UiSelectItem
              v-for="category in shown"
              :key="category.id"
              :value="String(category.id)"
              :text-value="category.name"
            >
              <span
                class="bgc min-w-0 before:shrink-0"
                :class="`element-${category.color ?? 'none'}`"
              >
                <span class="min-w-0 wrap-anywhere">{{ capitalize(category.name) }}</span>
              </span>
            </UiSelectItem>
          </UiSelectContent>
        </UiSelect>
      </div>

      <WarningNote
        v-if="hasPrivateCategory(linked) && !event.hidden"
        data-testid="event-category-private"
      >
        {{ privateCategoriesText(event, "makesPrivate") }}
      </WarningNote>
    </div>
  </div>
</template>
