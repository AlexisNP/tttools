<script lang="ts" setup>
import { PhEyeClosed } from "@phosphor-icons/vue"
import { isSecretCategory } from "@@/models/Category"
import { isPrivateCharacter, type Character } from "@@/models/Characters"

const { character, gmId } = defineProps<{
  character: Character
  gmId?: string
}>()

const SHOWN_CATEGORIES = 2

const user = useSupabaseUser()
const link = computed(() =>
  user.value && gmId && user.value.sub === gmId
    ? `/my/characters/${character.id}`
    : characterPath(character.shortId)
)
const categories = computed(() => character.categories ?? [])
const otherCategories = computed(() => categories.value.slice(SHOWN_CATEGORIES))
const dates = computed(() => cardDates(character))
const isPrivate = computed(() => isPrivateCharacter(character))
</script>

<template>
  <UiCard
    class="grain grid h-full min-h-27 w-full grid-cols-[5rem_minmax(0,1fr)] sm:min-h-31 sm:grid-cols-[6rem_minmax(0,1fr)]"
    :link
    :label="character.name"
    data-testid="character-card"
  >
    <CharacterPortrait :image="character.portraitPath" variant="card" />

    <div class="grid content-start gap-1 px-3.5 py-3 sm:px-4.5 sm:py-4">
      <UiCardTitle>{{ character.name }}</UiCardTitle>
      <p v-if="character.description" class="text-sm wrap-anywhere">
        {{ character.description }}
      </p>
      <p
        v-if="categories.length || isPrivate || dates"
        class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-caption text-muted-foreground"
        data-testid="character-card-meta"
      >
        <span
          v-for="category in categories.slice(0, SHOWN_CATEGORIES)"
          :key="category.id"
          class="bgc wrap-anywhere before:shrink-0"
          :class="`element-${category.color ?? 'none'}`"
          data-testid="character-card-category"
        >
          {{ capitalize(category.name) }}
          <PhEyeClosed
            v-if="isSecretCategory(category)"
            size="16"
            class="ml-1.5 shrink-0"
            role="img"
            :aria-label="$t('entity.character.category.hidden')"
            data-testid="character-card-secret"
          />
        </span>
        <span v-if="otherCategories.length" data-testid="character-card-more">
          <span aria-hidden="true">+{{ otherCategories.length }}</span>
          <span class="sr-only">
            {{ otherCategories.map(({ name }) => capitalize(name)).join(", ") }}
          </span>
        </span>
        <span v-if="isPrivate" class="inline-flex items-center gap-1.5">
          <PhEyeClosed size="16" />
          {{ $t("entity.character.private") }}
        </span>
        <span v-if="dates">{{ $t(`entity.character.${dates.key}`, dates.years) }}</span>
      </p>
    </div>
  </UiCard>
</template>
