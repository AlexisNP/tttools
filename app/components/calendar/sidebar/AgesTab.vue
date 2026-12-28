<script lang="ts" setup>
import { PhEyeClosed, PhEyeSlash, PhMagnifyingGlass, PhPushPin } from "@phosphor-icons/vue"
import type { CalendarCharacter } from "@@/models/Characters"
import type { CharacterAge } from "#shared/utils/calendar"

const PAGE_SIZE = 50

const { t } = useI18n()
const { getFormattedDateTitle, getCharacterAge, isCharacterPinned, toggleCharacterPin } =
  useCalendar()
const { sidebarDate, charactersWithAge, isReadOnly } = storeToRefs(useCalendar())
const { describeAge } = useCharacterAgeText()

const list = useTemplateRef<HTMLUListElement>("list")
const searchInput = useTemplateRef<{ $el: HTMLInputElement }>("searchInput")

const query = ref("")
const shownCount = ref(PAGE_SIZE)
watch(query, () => {
  shownCount.value = PAGE_SIZE
})

const found = computed(() => {
  const search = toSearchText(query.value)
  return charactersWithAge.value.filter(({ name }) => toSearchText(name).includes(search))
})

function secrecy(character: CalendarCharacter, { state }: CharacterAge) {
  if (character.moderation?.hiddenAt) {
    return { icon: PhEyeSlash, text: t("moderationNotice.hidden.character"), isModerated: true }
  }
  const isDeathShown = state === "dead" || state === "deathYear"
  const key = character.hidden
    ? "onCalendar.private"
    : character.hiddenBirth
      ? "ages.hiddenBirth"
      : character.hiddenDeath && isDeathShown
        ? "ages.hiddenDeath"
        : null
  return key && { icon: PhEyeClosed, text: t(`entity.character.${key}`), isModerated: false }
}

const rows = computed(() =>
  found.value.slice(0, shownCount.value).map((character) => {
    const age = getCharacterAge(character, sidebarDate.value)!
    return {
      character,
      ...describeAge(character, age),
      secret: secrecy(character, age),
      isPinned: isCharacterPinned(character.id),
      link: isReadOnly.value ? characterPath(character.shortId) : `/my/characters/${character.id}`
    }
  })
)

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
  <div class="grid gap-3" data-testid="calendar-ages">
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
        v-for="{ character, age, note, secret, isPinned, link } in rows"
        :key="character.id"
        class="flex items-center gap-2.5 border-b border-border py-1.5"
        data-testid="calendar-ages-row"
      >
        <CharacterPortrait :image="character.portraitPath" variant="thumbnail" />
        <div class="grid min-w-0 flex-1 gap-0.5 text-sm">
          <NuxtLink
            :to="link"
            class="justify-self-start rounded-sm font-medium leading-snug wrap-anywhere hover:underline"
          >
            {{ character.name }}
          </NuxtLink>
          <p v-if="note" class="text-xs text-muted-foreground wrap-anywhere">{{ note }}</p>
          <p
            v-if="secret"
            class="flex items-center gap-1 text-xs"
            :class="secret.isModerated ? 'text-destructive' : 'text-muted-foreground'"
          >
            <component
              :is="secret.icon"
              size="14"
              weight="bold"
              class="shrink-0"
              aria-hidden="true"
            />
            {{ secret.text }}
          </p>
        </div>
        <p v-if="age" class="shrink-0 text-sm font-semibold tabular-nums">{{ age }}</p>
        <UiButton
          variant="ghost"
          size="icon-sm"
          class="shrink-0"
          :aria-label="$t('entity.character.ages.pin', { name: character.name })"
          :aria-pressed="isPinned"
          :data-pin="character.id"
          @click="togglePin(character.id, $event)"
        >
          <PhPushPin size="18" :weight="isPinned ? 'fill' : 'regular'" aria-hidden="true" />
        </UiButton>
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
