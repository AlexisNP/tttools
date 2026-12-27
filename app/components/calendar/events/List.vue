<script lang="ts" setup>
import {
  PhArrowsInLineVertical,
  PhArrowsOutLineVertical,
  PhEyeClosed,
  PhMagnifyingGlass
} from "@phosphor-icons/vue"
import { currentPageFill } from "@/lib/interactive"
import { cn } from "@/lib/utils"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { sortCategories } from "@@/models/Category"
import {
  EVENTS_PER_PAGE,
  filterEvents,
  groupEvents,
  pageOfGroups,
  searchableEvents,
  type EventListFilters,
  type EventListOrder
} from "~/utils/eventList"

const { t } = useI18n()
const { revealEditEventModal, deleteListedEvent } = useCalendar()
const { keptEvents, categories, lastActiveEvent } = storeToRefs(useCalendar())

const query = ref("")
const category = ref("all")
const visibility = ref<EventListFilters["visibility"]>("all")
const order = ref<EventListOrder>("category")
const page = ref(1)
const openIds = ref<string[]>([])

const listStart = useTemplateRef<HTMLElement>("listStart")

const sortedCategories = computed(() => sortCategories(categories.value))
const searchable = computed(() => searchableEvents(keptEvents.value))
const listed = computed(() =>
  filterEvents(searchable.value, {
    query: query.value,
    category:
      category.value === "all" || category.value === "none"
        ? category.value
        : Number(category.value),
    visibility: visibility.value
  })
)
const lastPage = computed(() => Math.max(1, Math.ceil(listed.value.length / EVENTS_PER_PAGE)))
const groups = computed(() =>
  pageOfGroups(
    groupEvents(listed.value, categories.value, order.value),
    page.value,
    EVENTS_PER_PAGE
  )
)

const openCount = computed(() => {
  const open = new Set(openIds.value)
  return listed.value.filter((event) => open.has(String(event.id))).length
})

const countText = computed(() => {
  const count = listed.value.length
  const total = keptEvents.value.length
  return count === total
    ? t("entity.calendar.events.count", { count }, count)
    : t("entity.calendar.events.countOf", { count, total }, count)
})

watch([query, category, visibility, order], () => {
  page.value = 1
})
watch(lastPage, (last) => {
  if (page.value > last) page.value = last
})

function setOrder(value: unknown) {
  if (value === "category" || value === "date") order.value = value
}

function goToPage(value: number) {
  page.value = value
  listStart.value?.scrollIntoView({ block: "start" })
}

function expandAll() {
  openIds.value = listed.value.map((event) => String(event.id))
}

function edit(event: CalendarEvent) {
  lastActiveEvent.value = structuredClone(toRaw(event))
  revealEditEventModal()
}
</script>

<template>
  <div>
    <div class="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_13.5rem_12rem]" role="search">
      <div class="relative max-lg:col-span-2">
        <PhMagnifyingGlass
          size="18"
          class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <UiInput
          v-model="query"
          type="search"
          autocomplete="off"
          class="pl-9"
          :placeholder="t('entity.calendar.events.search')"
          :aria-label="t('entity.calendar.events.search')"
          data-testid="events-search"
        />
      </div>

      <UiSelect v-model="category">
        <UiSelectTrigger
          class="min-w-0"
          :aria-label="t('entity.category.nameSingular')"
          data-testid="events-category"
        >
          <span class="truncate"><UiSelectValue /></span>
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="all">{{ t("entity.calendar.events.allCategories") }}</UiSelectItem>
          <UiSelectItem value="none">{{ t("entity.calendar.events.noCategory") }}</UiSelectItem>
          <UiSelectItem v-for="item in sortedCategories" :key="item.id" :value="String(item.id)">
            {{ capitalize(item.name) }}
          </UiSelectItem>
        </UiSelectContent>
      </UiSelect>

      <UiSelect v-model="visibility">
        <UiSelectTrigger
          class="min-w-0"
          :aria-label="t('entity.calendar.events.visibility')"
          data-testid="events-visibility"
        >
          <span class="truncate"><UiSelectValue /></span>
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="all">{{ t("entity.calendar.events.anyVisibility") }}</UiSelectItem>
          <UiSelectItem value="public">{{ t("entity.calendar.event.isPublic") }}</UiSelectItem>
          <UiSelectItem value="hidden">{{ t("entity.calendar.event.isHidden") }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
    </div>

    <div
      ref="listStart"
      class="mt-2 grid scroll-mt-4 grid-cols-2 items-center gap-2 md:mt-4 md:flex md:flex-wrap"
    >
      <UiToggleGroup
        type="single"
        variant="outline"
        class="max-md:col-span-2"
        :model-value="order"
        :aria-label="t('entity.calendar.events.order')"
        data-testid="events-order"
        @update:model-value="setOrder"
      >
        <UiToggleGroupItem
          value="category"
          class="h-9 whitespace-nowrap max-md:flex-1 md:h-7.5"
          data-testid="events-order-category"
        >
          {{ t("entity.calendar.events.byCategory") }}
        </UiToggleGroupItem>
        <UiToggleGroupItem
          value="date"
          class="h-9 whitespace-nowrap max-md:flex-1 md:h-7.5"
          data-testid="events-order-date"
        >
          {{ t("entity.calendar.events.byDate") }}
        </UiToggleGroupItem>
      </UiToggleGroup>
      <UiButton
        variant="outline"
        size="sm"
        class="gap-1.5"
        :disabled="openCount === listed.length"
        data-testid="events-expand-all"
        @click="expandAll"
      >
        <PhArrowsOutLineVertical size="16" aria-hidden="true" />
        {{ t("entity.calendar.events.expandAll") }}
      </UiButton>
      <UiButton
        variant="outline"
        size="sm"
        class="gap-1.5"
        :disabled="!openCount"
        data-testid="events-collapse-all"
        @click="openIds = []"
      >
        <PhArrowsInLineVertical size="16" aria-hidden="true" />
        {{ t("entity.calendar.events.collapseAll") }}
      </UiButton>
      <p
        class="text-sm text-muted-foreground max-md:col-span-2 max-md:py-1 md:order-first md:mr-auto md:max-lg:w-full"
        aria-live="polite"
        data-testid="events-count"
      >
        {{ countText }}
      </p>
    </div>

    <p
      v-if="!listed.length"
      class="py-10 text-center text-muted-foreground"
      data-testid="events-no-match"
    >
      {{ t("entity.calendar.events.noMatch") }}
    </p>

    <section
      v-for="group in groups"
      :key="group.key"
      class="mt-4 md:mt-6"
      data-testid="events-group"
    >
      <h2 v-if="group.key === 'date'" class="sr-only">{{ t("entity.calendar.events.byDate") }}</h2>
      <header v-else class="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2
          class="bgc min-w-0 font-display text-card-title before:shrink-0"
          :class="`element-${group.category?.color ?? 'none'}`"
        >
          <span class="min-w-0 wrap-anywhere">
            {{
              group.category
                ? capitalize(group.category.name)
                : t("entity.calendar.events.noCategory")
            }}
          </span>
        </h2>
        <span class="text-sm text-muted-foreground">
          {{ t("entity.calendar.events.count", { count: group.total }, group.total) }}
        </span>
        <span
          v-if="group.category?.hidden"
          class="flex items-center gap-1 text-sm text-muted-foreground"
        >
          <PhEyeClosed size="16" aria-hidden="true" />
          {{ t("entity.calendar.events.hiddenCategory") }}
        </span>
      </header>

      <UiAccordion
        v-model="openIds"
        type="multiple"
        class="divide-y divide-border rounded-md border border-border bg-card"
      >
        <CalendarEventsRow
          v-for="event in group.events"
          :key="event.id"
          :event
          :show-category="group.key === 'date'"
          @edit="edit(event)"
          @delete="deleteListedEvent(event)"
        />
      </UiAccordion>
    </section>

    <div
      v-if="listed.length > EVENTS_PER_PAGE"
      class="mt-6 flex justify-end max-md:justify-center"
      data-testid="events-pagination"
    >
      <UiPagination
        :page
        :total="listed.length"
        :items-per-page="EVENTS_PER_PAGE"
        :sibling-count="1"
        show-edges
        @update:page="goToPage"
      >
        <UiPaginationList v-slot="{ items }" class="flex items-center gap-1">
          <UiPaginationPrev />
          <template v-for="(item, index) in items">
            <UiPaginationListItem
              v-if="item.type === 'page'"
              :key="index"
              :value="item.value"
              as-child
            >
              <UiButton :class="cn('size-8 md:size-10 p-0', currentPageFill)" variant="outline">
                {{ item.value }}
              </UiButton>
            </UiPaginationListItem>
            <UiPaginationEllipsis v-else :key="item.type" :index="index" />
          </template>
          <UiPaginationNext />
        </UiPaginationList>
      </UiPagination>
    </div>
  </div>
</template>
