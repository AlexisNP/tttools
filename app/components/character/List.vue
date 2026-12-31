<script lang="ts" setup>
import { PhDownloadSimple } from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import { sortCategories, type Category } from "@@/models/Category"
import type { Character } from "@@/models/Characters"
import type { World } from "@@/models/World"
import type { CharacterRow } from "#components"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import { pageOfGroups } from "~/utils/category/categoryGroups"
import {
  CHARACTERS_PER_PAGE,
  filterCharacters,
  groupCharacters,
  sortCharacters,
  type CharacterGroup,
  type CharacterListFilters,
  type CharacterListOrder
} from "~/utils/character/characterList"

const { characters, categories, world, calendars, reload } = defineProps<{
  characters: Character[]
  categories?: Category[]
  world: World
  calendars?: Calendar[]
  reload: () => Promise<unknown>
}>()

const { t, locale } = useI18n()
const { toast } = useToast()

const query = ref("")
const visibility = ref<CharacterListFilters["visibility"]>("all")
const chosenCategory = ref("all")
const chosenOrder = ref<CharacterListOrder>("category")

const listStart = useTemplateRef<HTMLElement>("listStart")
const searchField = useTemplateRef("searchField")
const selectAll = useTemplateRef("selectAll")
const rows = useTemplateRef<InstanceType<typeof CharacterRow>[]>("rows")

const knownCategories = computed(() => {
  const used = characters.flatMap((character) => character.categories ?? [])
  const byId = new Map([...used, ...(categories ?? [])].map((item) => [item.id, item]))
  return sortCategories([...byId.values()])
})
const hasCategories = computed(() => knownCategories.value.length > 0)

const category = computed({
  get: () => {
    const isKnown = knownCategories.value.some(({ id }) => String(id) === chosenCategory.value)
    return isKnown || (hasCategories.value && chosenCategory.value === "none")
      ? chosenCategory.value
      : "all"
  },
  set: (value) => {
    chosenCategory.value = value
  }
})
const orders = computed(() => [
  ...(hasCategories.value
    ? [{ value: "category" as const, label: t("entity.character.list.byCategory") }]
    : []),
  { value: "name" as const, label: t("entity.character.list.byName") },
  { value: "edit" as const, label: t("entity.character.list.byEdit") }
])
const order = computed({
  get: () =>
    chosenOrder.value === "category" && !hasCategories.value ? "name" : chosenOrder.value,
  set: (value) => {
    chosenOrder.value = value
  }
})

const listed = computed(() =>
  sortCharacters(
    filterCharacters(characters, {
      query: query.value,
      category:
        category.value === "all" || category.value === "none"
          ? category.value
          : Number(category.value),
      visibility: visibility.value
    }),
    order.value,
    locale.value
  )
)
const allGroups = computed(() => {
  const shown =
    category.value === "all"
      ? knownCategories.value
      : knownCategories.value.filter(({ id }) => String(id) === category.value)
  return groupCharacters(listed.value, shown, order.value)
})
const lineCount = computed(() => allGroups.value.reduce((sum, { total }) => sum + total, 0))
const page = useListPage(() => lineCount.value, CHARACTERS_PER_PAGE)
const groups = computed(() => pageOfGroups(allGroups.value, page.value, CHARACTERS_PER_PAGE))
const showCategories = computed(() =>
  order.value === "category"
    ? listed.value.some((character) => (character.categories?.length ?? 0) > 1)
    : hasCategories.value
)
const {
  isSelected,
  select,
  setAllSelected,
  selectedItems: selectedCharacters,
  allSelected
} = useListSelection(listed)

const countText = computed(() => {
  const count = listed.value.length
  const total = characters.length
  return count === total
    ? t("entity.character.list.count", { count }, count)
    : t("entity.character.list.countOf", { count, total }, count)
})

watch([query, category, visibility, order], () => {
  page.value = 1
})

function goToPage(value: number) {
  page.value = value
  listStart.value?.scrollIntoView({ block: "start" })
}

function focusListStart() {
  const start = listed.value.length ? selectAll : searchField
  start.value?.focus()
}

function focusRow(
  id: number | undefined,
  group: CharacterGroup["key"] | undefined,
  action: "edit" | "delete"
) {
  const lines = rows.value?.filter((other) => other.id === id)
  const row = lines?.find((other) => other.group === group) ?? lines?.[0]
  if (row) row.focus(action)
  else focusListStart()
}

const edited = shallowRef<Character>()
const openedFrom = ref<CharacterGroup["key"]>()
const loadingId = ref<number>()
const isEditing = ref(false)
const hasOpenedEdit = useOpenedOnce(isEditing)

async function edit({ id }: Character, group: CharacterGroup["key"]) {
  if (loadingId.value !== undefined) return
  loadingId.value = id
  const { data } = await tryCatch(
    $fetch<{ data: Character | null }>("/api/characters/query", { query: { id } })
  )
  loadingId.value = undefined
  if (!data?.data) {
    toast({
      title: t("entity.character.list.loadOneError"),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
    return
  }
  edited.value = data.data
  openedFrom.value = group
  isEditing.value = true
}

async function handleSaved() {
  await reload()
  isEditing.value = false
}

function handleEditClosed(event: Event) {
  event.preventDefault()
  focusRow(edited.value?.id, openedFrom.value, "edit")
}

const isBulkEditing = ref(false)
const hasOpenedBulk = useOpenedOnce(isBulkEditing)

function clearSelection() {
  setAllSelected(false)
  focusListStart()
}

async function handleBulkSaved() {
  await reload()
  setAllSelected(false)
  isBulkEditing.value = false
}

function handleBulkClosed(event: Event) {
  if (selectedCharacters.value.length) return
  event.preventDefault()
  focusListStart()
}

const isExporting = ref(false)
const hasOpenedExport = useOpenedOnce(isExporting)

const deleted = shallowRef<Character>()
const isDeleting = ref(false)
const hasOpenedDelete = useOpenedOnce(isDeleting)
let isGone = false

function confirmDelete(character: Character, group: CharacterGroup["key"]) {
  isGone = false
  deleted.value = character
  openedFrom.value = group
  isDeleting.value = true
}

function handleDeleted() {
  isGone = true
  isDeleting.value = false
  toast({
    title: t("entity.character.deleted", { name: deleted.value?.name }),
    variant: "success",
    duration: ToastLifetime.SHORT
  })
}

async function handleDeleteClosed() {
  if (isGone) {
    await reload()
    await nextTick()
  }
  focusRow(deleted.value?.id, openedFrom.value, "delete")
}
</script>

<template>
  <div>
    <p
      v-if="categories && !hasCategories"
      class="mb-4 text-sm text-muted-foreground"
      data-testid="characters-first-category"
    >
      {{ t("entity.character.category.first") }}
    </p>

    <div
      class="grid grid-cols-2 gap-2"
      :class="
        hasCategories
          ? 'lg:grid-cols-[minmax(0,1fr)_13.5rem_12rem]'
          : 'md:grid-cols-[minmax(0,1fr)_12rem]'
      "
      role="search"
    >
      <ListSearchField
        ref="searchField"
        v-model="query"
        kind="characters"
        :label="t('entity.character.list.search')"
        :class="hasCategories ? 'max-lg:col-span-2' : 'max-md:col-span-2'"
      />

      <UiSelect v-if="hasCategories" v-model="category">
        <UiSelectTrigger
          class="min-w-0"
          :aria-label="t('entity.category.nameSingular')"
          data-testid="characters-category"
        >
          <span class="truncate"><UiSelectValue /></span>
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="all">{{ t("entity.character.list.allCategories") }}</UiSelectItem>
          <UiSelectItem value="none">{{ t("entity.character.category.none") }}</UiSelectItem>
          <UiSelectItem v-for="item in knownCategories" :key="item.id" :value="String(item.id)">
            {{ capitalize(item.name) }}
          </UiSelectItem>
        </UiSelectContent>
      </UiSelect>

      <UiSelect v-model="visibility">
        <UiSelectTrigger
          class="min-w-0"
          :class="{ 'max-md:col-span-2': !hasCategories }"
          :aria-label="t('ui.contentState.label')"
          data-testid="characters-visibility"
        >
          <span class="truncate"><UiSelectValue /></span>
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="all">{{ t("entity.character.list.anyVisibility") }}</UiSelectItem>
          <UiSelectItem value="public">{{ t("entity.character.public") }}</UiSelectItem>
          <UiSelectItem value="private">{{ t("entity.character.private") }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
    </div>

    <div
      ref="listStart"
      class="mt-2 grid scroll-mt-4 gap-2 md:mt-4 md:flex md:flex-wrap md:items-center"
    >
      <ListSelectAll
        ref="selectAll"
        kind="characters"
        :label="t('entity.character.list.selectAll')"
        :count-text="countText"
        :disabled="!listed.length"
        :model-value="allSelected"
        class="max-md:order-last md:mr-auto"
        @update:model-value="setAllSelected"
      />
      <ChoiceToggle
        v-model="order"
        :options="orders"
        item-test-id="characters-order"
        item-class="h-9 whitespace-nowrap max-md:flex-auto max-md:px-2 md:h-7.5"
        :aria-label="t('entity.character.list.order')"
        data-testid="characters-order"
      />
    </div>

    <p
      v-if="!listed.length"
      class="py-10 text-center text-muted-foreground"
      data-testid="characters-no-match"
    >
      {{ t("entity.character.list.noMatch") }}
    </p>

    <section
      v-for="group in groups"
      :key="group.key"
      class="mt-4 md:mt-6"
      data-testid="characters-group"
    >
      <h2 v-if="group.key === 'all'" class="sr-only">
        {{ t(`entity.character.list.${order === "edit" ? "byEdit" : "byName"}`) }}
      </h2>
      <ListCategoryHeader
        v-else
        :category="group.category"
        :none-text="t('entity.character.category.none')"
        :count-text="t('entity.character.list.count', { count: group.total }, group.total)"
        :private-text="t('entity.character.category.private')"
      />

      <ul class="divide-y divide-border rounded-md border border-border bg-card">
        <CharacterRow
          v-for="character in group.items"
          :key="character.id"
          ref="rows"
          :character
          :selected="isSelected(character)"
          :group="group.key"
          :show-categories="showCategories"
          :editable="!!calendars"
          :loading="loadingId === character.id"
          @update:selected="select(character, $event)"
          @edit="edit(character, group.key)"
          @delete="confirmDelete(character, group.key)"
        />
      </ul>
    </section>

    <ListPagination
      :page
      :total="lineCount"
      :page-size="CHARACTERS_PER_PAGE"
      class="mt-6 max-md:justify-center"
      data-testid="characters-pagination"
      @update:page="goToPage"
    />

    <ListBulkBar
      v-if="selectedCharacters.length"
      kind="characters"
      class="mt-6"
      :region-label="t('entity.character.list.bulk.region')"
      :selected-text="
        t(
          'entity.character.list.selected',
          { count: selectedCharacters.length },
          selectedCharacters.length
        )
      "
      :clear-text="t('entity.character.list.clear')"
      :edit-text="
        t(
          'entity.character.list.bulk.title',
          { count: selectedCharacters.length },
          selectedCharacters.length
        )
      "
      @clear="clearSelection"
      @edit="isBulkEditing = true"
    >
      <template #actions>
        <UiButton
          type="button"
          variant="outline"
          class="gap-1.5 max-md:flex-auto"
          data-testid="characters-bulk-export"
          @click="isExporting = true"
        >
          <PhDownloadSimple size="16" aria-hidden="true" />
          {{ t("entity.character.files.export") }}
        </UiButton>
      </template>
    </ListBulkBar>

    <LazyCharacterDialogBulk
      v-if="hasOpenedBulk"
      :open="isBulkEditing"
      :characters="selectedCharacters"
      :categories="knownCategories"
      :world
      @saved="handleBulkSaved"
      @close="isBulkEditing = false"
      @closed="handleBulkClosed"
    />
    <LazyCharacterDialogExport
      v-if="hasOpenedExport"
      :open="isExporting"
      :characters="selectedCharacters"
      :world
      :is-whole="selectedCharacters.length === characters.length"
      @close="isExporting = false"
    />
    <LazyCharacterDialogDetails
      v-if="hasOpenedEdit && calendars"
      :open="isEditing"
      :character="edited"
      :world
      :calendars
      @saved="handleSaved"
      @close="isEditing = false"
      @closed="handleEditClosed"
    />
    <LazyCharacterDialogDelete
      v-if="hasOpenedDelete && deleted"
      :open="isDeleting"
      :title="t('entity.character.delete')"
      :text="t('entity.character.deleteText', { name: deleted.name })"
      :url="`/api/characters/${deleted.id}`"
      @deleted="handleDeleted"
      @close="isDeleting = false"
      @closed="handleDeleteClosed"
    />
  </div>
</template>
