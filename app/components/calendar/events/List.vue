<script lang="ts" setup>
import { PhArrowsInLineVertical, PhArrowsOutLineVertical, PhTrash } from "@phosphor-icons/vue"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { sortCategories } from "@@/models/Category"
import { pageOfGroups } from "~/utils/category/categoryGroups"
import {
  EVENTS_PER_PAGE,
  filterEvents,
  groupEvents,
  searchableEvents,
  type EventListFilters,
  type EventListOrder
} from "~/utils/events/eventList"

const emit = defineEmits<{ selecting: [isSelecting: boolean] }>()

const { t } = useI18n()
const { revealEditEventModal, deleteListedEvent } = useCalendar()
const { keptEvents, categories, lastActiveEvent } = storeToRefs(useCalendar())

const query = ref("")
const category = ref("all")
const visibility = ref<EventListFilters["visibility"]>("all")
const order = ref<EventListOrder>("category")
const orders = computed(() => [
  { value: "category" as const, label: t("entity.calendar.events.byCategory") },
  { value: "date" as const, label: t("entity.calendar.events.byDate") }
])
const openIds = ref<string[]>([])

const isBulkDialogOpen = ref(false)
const isDeleting = ref(false)
const hasOpenedDelete = useOpenedOnce(isDeleting)

const listStart = useTemplateRef<HTMLElement>("listStart")
const searchField = useTemplateRef("searchField")
const selectAll = useTemplateRef("selectAll")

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
const allGroups = computed(() => {
  const shown =
    category.value === "all"
      ? categories.value
      : categories.value.filter(({ id }) => String(id) === category.value)
  return groupEvents(listed.value, shown, order.value)
})
const lineCount = computed(() => allGroups.value.reduce((sum, { total }) => sum + total, 0))
const page = useListPage(() => lineCount.value, EVENTS_PER_PAGE)
const groups = computed(() => pageOfGroups(allGroups.value, page.value, EVENTS_PER_PAGE))

const openCount = computed(() => {
  const open = new Set(openIds.value)
  return listed.value.filter((event) => open.has(String(event.id))).length
})

const {
  isSelected,
  select,
  setAllSelected,
  selectedItems: selectedEvents,
  allSelected
} = useListSelection(listed)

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

watch(
  () => selectedEvents.value.length > 0,
  (isSelecting) => emit("selecting", isSelecting),
  { immediate: true }
)

function focusListStart() {
  const start = listed.value.length ? selectAll : searchField
  start.value?.focus()
}

function clearSelection() {
  setAllSelected(false)
  focusListStart()
}

function restoreFocus(event: Event) {
  if (selectedEvents.value.length) return
  event.preventDefault()
  focusListStart()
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
      <ListSearchField
        ref="searchField"
        v-model="query"
        kind="events"
        :label="t('entity.calendar.events.search')"
        class="max-lg:col-span-2"
      />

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
      <ListSelectAll
        ref="selectAll"
        kind="events"
        :label="t('entity.calendar.events.selectAll')"
        :count-text="countText"
        :disabled="!listed.length"
        :model-value="allSelected"
        class="max-md:order-last max-md:col-span-2 md:mr-auto md:max-lg:w-full"
        @update:model-value="setAllSelected"
      />
      <ChoiceToggle
        v-model="order"
        :options="orders"
        item-test-id="events-order"
        item-class="h-9 whitespace-nowrap max-md:flex-1 md:h-7.5"
        class="max-md:col-span-2"
        :aria-label="t('entity.calendar.events.order')"
        data-testid="events-order"
      />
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
      <ListCategoryHeader
        v-else
        :category="group.category"
        :none-text="t('entity.calendar.events.noCategory')"
        :count-text="t('entity.calendar.events.count', { count: group.total }, group.total)"
        :private-text="t('entity.calendar.events.hiddenCategory')"
      />

      <UiAccordion
        v-model="openIds"
        type="multiple"
        class="divide-y divide-border rounded-md border border-border bg-card"
      >
        <CalendarEventsRow
          v-for="event in group.items"
          :key="event.id"
          :event
          :selected="isSelected(event)"
          :group="group.key"
          @update:selected="select(event, $event)"
          @edit="edit(event)"
          @delete="deleteListedEvent(event)"
        />
      </UiAccordion>
    </section>

    <ListPagination
      :page
      :total="lineCount"
      :page-size="EVENTS_PER_PAGE"
      class="mt-6 max-md:justify-center"
      data-testid="events-pagination"
      @update:page="goToPage"
    />

    <ListBulkBar
      v-if="selectedEvents.length"
      kind="events"
      class="mt-6"
      :region-label="t('entity.calendar.events.bulk.region')"
      :selected-text="
        t(
          'entity.calendar.events.selected',
          { count: selectedEvents.length },
          selectedEvents.length
        )
      "
      :clear-text="t('entity.calendar.events.clear')"
      :edit-text="
        t(
          'entity.calendar.events.bulk.title',
          { count: selectedEvents.length },
          selectedEvents.length
        )
      "
      :edit-short-text="t('ui.action.edit')"
      @clear="clearSelection"
      @edit="isBulkDialogOpen = true"
    >
      <template #actions>
        <UiButton
          type="button"
          variant="destructive"
          class="gap-1.5 max-md:flex-auto"
          data-testid="events-bulk-delete"
          @click="isDeleting = true"
        >
          <PhTrash size="16" aria-hidden="true" />
          {{ t("ui.action.delete") }}
        </UiButton>
      </template>
    </ListBulkBar>
    <CalendarEventsBulkDialog
      v-model:open="isBulkDialogOpen"
      :events="selectedEvents"
      @saved="setAllSelected(false)"
      @close-auto-focus="restoreFocus"
    />
    <LazyCalendarEventsDeleteDialog
      v-if="hasOpenedDelete"
      v-model:open="isDeleting"
      :events="selectedEvents"
      @deleted="setAllSelected(false)"
      @close-auto-focus="restoreFocus"
    />
  </div>
</template>
