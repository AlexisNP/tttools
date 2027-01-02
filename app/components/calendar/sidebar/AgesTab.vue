<script lang="ts" setup>
import { PhMagnifyingGlass, PhPushPin } from "@phosphor-icons/vue"
import type { CalendarCharacter } from "@@/models/Characters"

const PAGE_SIZE = 50

const {
  getFormattedDateTitle,
  getCharacterAge,
  isCharacterPinned,
  toggleCharacterPin,
  selectDate,
  closeDetails,
  characterLink
} = useCalendar()
const { closeSidebar } = useUiStore()
const { sidebarDate, listedCharacters, isDetailsOpen, details } = storeToRefs(useCalendar())

const list = useTemplateRef<HTMLUListElement>("list")
const searchInput = useTemplateRef<{ $el: HTMLInputElement }>("searchInput")

const query = ref("")
const shownCount = ref(PAGE_SIZE)
watch(query, () => {
  shownCount.value = PAGE_SIZE
})

const found = computed(() => {
  const search = toSearchText(query.value)
  return listedCharacters.value.filter(({ name }) => toSearchText(name).includes(search))
})

const rows = computed(() => found.value.slice(0, shownCount.value))

function agesOnDate(character: CalendarCharacter) {
  const age = getCharacterAge(character, sidebarDate.value)
  return age ? [age] : []
}

watch(
  () => (isDetailsOpen.value && details.value?.kind === "event" ? details.value.event : null),
  (event) => event && selectDate(event.startDate)
)

function showCalendar() {
  closeDetails()
  closeSidebar()
}

async function togglePin(id: number, event: MouseEvent) {
  const isPointer = event.detail > 0
  toggleCharacterPin(id)
  await nextTick()
  const pin = list.value?.querySelector<HTMLElement>(`[data-pin="${id}"]`)
  const target = pin ?? searchInput.value?.$el
  target?.focus({ preventScroll: isPointer })
}

async function showMore() {
  const firstNew = shownCount.value
  shownCount.value += PAGE_SIZE
  await nextTick()
  list.value?.children[firstNew]?.querySelector<HTMLElement>("a")?.focus()
}
</script>

<template>
  <div class="grid gap-3" data-testid="calendar-ages" data-keeps-event-details>
    <dl class="grid gap-0.5">
      <dt class="text-sm text-muted-foreground">{{ $t("entity.character.ages.on") }}</dt>
      <dd class="font-semibold wrap-anywhere" data-testid="calendar-ages-date">
        {{ getFormattedDateTitle(sidebarDate, true) }}
      </dd>
    </dl>

    <div class="relative" role="search">
      <PhMagnifyingGlass
        size="18"
        class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <UiInput
        ref="searchInput"
        v-model="query"
        type="search"
        autocomplete="off"
        class="h-9 pl-9 text-sm"
        :placeholder="$t('entity.character.ages.search')"
        :aria-label="$t('entity.character.ages.search')"
        data-testid="calendar-ages-search"
      />
    </div>

    <ul v-if="rows.length" ref="list" class="grid">
      <li
        v-for="character in rows"
        :key="character.id"
        class="border-b border-border"
        data-testid="calendar-ages-row"
      >
        <CalendarCharacterAge
          :character
          :ages="agesOnDate(character)"
          :link="characterLink(character)"
          @go="showCalendar"
        >
          <UiButton
            v-if="character.birth"
            variant="ghost"
            size="icon-sm"
            class="shrink-0"
            :aria-label="$t('entity.character.ages.pin', { name: character.name })"
            :aria-pressed="isCharacterPinned(character.id)"
            :data-pin="character.id"
            @click="togglePin(character.id, $event)"
          >
            <PhPushPin
              size="18"
              :weight="isCharacterPinned(character.id) ? 'fill' : 'regular'"
              aria-hidden="true"
            />
          </UiButton>
        </CalendarCharacterAge>
      </li>
    </ul>
    <p v-else class="text-sm text-muted-foreground" role="status" data-testid="calendar-ages-none">
      {{ $t("entity.character.ages.none") }}
    </p>

    <UiButton
      v-if="found.length > rows.length"
      variant="outline"
      size="sm"
      data-testid="calendar-ages-more"
      @click="showMore"
    >
      {{ $t("entity.character.ages.showMore") }}
    </UiButton>
  </div>
</template>
