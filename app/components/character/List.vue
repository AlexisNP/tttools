<script lang="ts" setup>
import { PhMagnifyingGlass } from "@phosphor-icons/vue"
import type { Character } from "@@/models/Characters"
import {
  CHARACTERS_PER_PAGE,
  filterCharacters,
  sortCharacters,
  type CharacterListFilters,
  type CharacterListOrder
} from "~/utils/character/characterList"

const { characters, gmId } = defineProps<{ characters: Character[]; gmId?: string }>()

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const query = ref("")
const visibility = ref<CharacterListFilters["visibility"]>("all")
const order = ref<CharacterListOrder>("name")

const listed = computed(() =>
  sortCharacters(
    filterCharacters(characters, { query: query.value, visibility: visibility.value }),
    order.value,
    locale.value
  )
)
const countText = computed(() => {
  const count = listed.value.length
  const total = characters.length
  return count === total
    ? t("entity.character.list.count", { count }, count)
    : t("entity.character.list.countOf", { count, total }, count)
})

const lastPage = computed(() => Math.max(1, Math.ceil(listed.value.length / CHARACTERS_PER_PAGE)))
const page = computed({
  get: () => {
    const value = Number(route.query.page)
    return Number.isInteger(value) && value > 0 ? Math.min(value, lastPage.value) : 1
  },
  set: (value) =>
    router.replace({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
})
const shown = computed(() =>
  listed.value.slice((page.value - 1) * CHARACTERS_PER_PAGE, page.value * CHARACTERS_PER_PAGE)
)

watch([query, visibility, order], () => {
  if (route.query.page) page.value = 1
})

const listStart = useTemplateRef<HTMLElement>("listStart")
function goToPage(value: number) {
  page.value = value
  listStart.value?.scrollIntoView({ block: "start" })
}
</script>

<template>
  <div>
    <div
      class="grid gap-2 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12.5rem_14.5rem]"
      role="search"
    >
      <div class="relative md:max-lg:col-span-2">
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
          :placeholder="t('entity.character.list.search')"
          :aria-label="t('entity.character.list.search')"
          data-testid="characters-search"
        />
      </div>

      <UiSelect v-model="visibility">
        <UiSelectTrigger
          class="min-w-0"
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

      <UiSelect v-model="order">
        <UiSelectTrigger
          class="min-w-0"
          :aria-label="t('entity.character.list.order')"
          data-testid="characters-order"
        >
          <span class="truncate"><UiSelectValue /></span>
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="name">{{ t("entity.character.list.byName") }}</UiSelectItem>
          <UiSelectItem value="edit">{{ t("entity.character.list.byEdit") }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
    </div>

    <p
      ref="listStart"
      class="my-4 scroll-mt-4 text-sm text-muted-foreground"
      aria-live="polite"
      data-testid="characters-count"
    >
      {{ countText }}
    </p>

    <p
      v-if="!listed.length"
      class="py-10 text-center text-muted-foreground"
      data-testid="characters-no-match"
    >
      {{ t("entity.character.list.noMatch") }}
    </p>
    <ul v-else class="grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">
      <li v-for="character in shown" :key="character.id">
        <CharacterPreviewCard :character :gm-id="gmId" />
      </li>
    </ul>

    <ListPagination
      :page
      :total="listed.length"
      :page-size="CHARACTERS_PER_PAGE"
      class="mt-6 max-md:justify-center"
      data-testid="characters-pagination"
      @update:page="goToPage"
    />
  </div>
</template>
