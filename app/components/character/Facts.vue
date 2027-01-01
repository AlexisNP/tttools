<script lang="ts" setup>
import { PhArrowSquareOut, PhEyeClosed } from "@phosphor-icons/vue"
import { isWebLink } from "@@/models/CalendarEvent"
import { isSecretCategory } from "@@/models/Category"
import type { Character } from "@@/models/Characters"

const { character, readOnly = false } = defineProps<{
  character: Character
  readOnly?: boolean
}>()

defineSlots<{ default?: () => unknown }>()

const { t, locale } = useI18n()
const store = useCalendar()
const { activeCalendar } = storeToRefs(store)

const calendar = computed(() =>
  character.calendarId && activeCalendar.value?.id === character.calendarId
    ? activeCalendar.value
    : null
)
const calendarLink = computed(() =>
  readOnly ? calendarPath(calendar.value?.shortId) : `/my/calendars/${calendar.value?.id}`
)

const categories = computed(() => character.categories ?? [])
const age = computed(() => {
  const count = calendar.value ? characterAge(character, calendar.value.today) : null
  if (count === null) return null
  return t(`entity.character.${character.death ? "ageAtDeath" : "ageYears"}`, { count }, count)
})

const facts = computed(() => {
  const write = (date: Character["birth"]) =>
    date ? characterDate(date, calendar.value ? store : null) : null
  return [
    {
      key: "pronouns",
      text: shownPronouns(character.pronouns, locale.value) || null,
      hidden: false
    },
    { key: "born", text: write(character.birth), hidden: character.hiddenBirth },
    { key: "died", text: write(character.death), hidden: character.hiddenDeath },
    { key: "age", text: age.value, hidden: false }
  ].filter(({ text }) => text !== null)
})
</script>

<template>
  <div
    v-if="categories.length || facts.length || $slots.default"
    class="grid content-start gap-4 lg:gap-5"
  >
    <slot />
    <dl v-if="categories.length || facts.length" class="grid gap-3">
      <div v-if="categories.length" data-testid="character-category">
        <dt class="text-caption text-muted-foreground">
          {{ $t(`entity.category.${categories.length > 1 ? "namePlural" : "nameSingular"}`) }}
        </dt>
        <template v-for="category in categories" :key="category.id">
          <dd
            class="bgc wrap-anywhere before:shrink-0"
            :class="`element-${category.color ?? 'none'}`"
          >
            {{ capitalize(category.name) }}
          </dd>
          <dd
            v-if="isSecretCategory(category)"
            class="flex items-center gap-1.5 pl-5 text-caption text-muted-foreground"
            data-testid="character-category-hidden"
          >
            <PhEyeClosed size="16" class="shrink-0" />
            {{ $t("entity.character.category.hidden") }}
          </dd>
        </template>
      </div>
      <div v-for="fact in facts" :key="fact.key" :data-testid="`character-${fact.key}`">
        <dt class="text-caption text-muted-foreground">{{ $t(`entity.character.${fact.key}`) }}</dt>
        <dd class="wrap-anywhere">{{ fact.text }}</dd>
        <dd
          v-if="fact.hidden"
          class="flex items-center gap-1.5 text-caption text-muted-foreground"
          data-testid="character-date-hidden"
        >
          <PhEyeClosed size="16" class="shrink-0" />
          {{ $t("entity.character.dates.hidden") }}
        </dd>
      </div>
    </dl>
  </div>

  <div
    v-if="(calendar && (character.birth || character.death)) || isWebLink(character.wiki)"
    class="grid gap-2 text-sm max-lg:col-span-full"
  >
    <i18n-t
      v-if="calendar && (character.birth || character.death)"
      keypath="entity.character.dates.in"
      tag="p"
      scope="global"
      class="text-muted-foreground"
      data-testid="character-calendar"
    >
      <template #calendar>
        <NuxtLink
          :to="calendarLink"
          class="text-primary-strong underline underline-offset-4 hover:text-foreground"
          >{{ calendar.name }}</NuxtLink
        >
      </template>
    </i18n-t>
    <p v-if="isWebLink(character.wiki)">
      <a
        :href="character.wiki"
        target="_blank"
        rel="noopener noreferrer nofollow"
        class="inline-flex items-center gap-1.5 text-primary-strong underline underline-offset-4 hover:text-foreground"
        data-testid="character-wiki"
      >
        {{ $t("entity.character.wikiPage") }}
        <PhArrowSquareOut size="16" />
      </a>
    </p>
  </div>
</template>
