<script lang="ts" setup>
import { PhEyeClosed, PhEyeSlash } from "@phosphor-icons/vue"
import { isPrivateCharacter, type CalendarCharacter } from "@@/models/Characters"
import type { CharacterAge } from "#shared/utils/calendar"

const { character, ages } = defineProps<{
  character: CalendarCharacter
  ages: CharacterAge[]
  link?: string
}>()
const emit = defineEmits<{ go: [] }>()
defineSlots<{ default?: () => unknown }>()

const { t } = useI18n()
const { describeAges } = useCharacterAgeText()

const text = computed(() => describeAges(character, ages))

const isModerated = computed(() => Boolean(character.moderation?.hiddenAt))
const secret = computed(() => {
  if (isModerated.value) return t("moderationNotice.hidden.character")
  if (isPrivateCharacter(character)) return t("entity.character.onCalendar.private")
  if (character.hiddenBirth) return t("entity.character.ages.hiddenBirth")
  const isDeathShown = ages.some(({ state }) => state === "dead" || state === "deathYear")
  return character.hiddenDeath && isDeathShown ? t("entity.character.ages.hiddenDeath") : null
})
</script>

<template>
  <div class="flex items-center gap-2.5 py-1.5">
    <CalendarCharacterMenu :character @go="emit('go')" />
    <div class="grid min-w-0 flex-1 gap-0.5 text-sm">
      <NuxtLink
        v-if="link"
        :to="link"
        class="justify-self-start rounded-sm font-medium leading-snug wrap-anywhere hover:underline"
      >
        {{ character.name }}
      </NuxtLink>
      <p v-else class="font-medium leading-snug wrap-anywhere">{{ character.name }}</p>
      <p
        v-if="text.note"
        class="text-xs text-muted-foreground wrap-anywhere in-[.event-popover]:text-inherit"
      >
        {{ text.note }}
      </p>
      <p
        v-if="secret"
        class="flex items-center gap-1 text-xs in-[.event-popover]:text-inherit"
        :class="isModerated ? 'text-destructive' : 'text-muted-foreground'"
      >
        <component
          :is="isModerated ? PhEyeSlash : PhEyeClosed"
          size="14"
          weight="bold"
          class="shrink-0"
          aria-hidden="true"
        />
        {{ secret }}
      </p>
    </div>
    <p v-if="text.age" class="shrink-0 text-sm font-semibold tabular-nums">
      <template v-if="text.spokenAge">
        <span aria-hidden="true">{{ text.age }}</span>
        <span class="sr-only">{{ text.spokenAge }}</span>
      </template>
      <template v-else>{{ text.age }}</template>
    </p>
    <slot />
  </div>
</template>
