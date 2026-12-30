<script lang="ts" setup>
import { PhEyeClosed, PhEyeSlash, PhUser } from "@phosphor-icons/vue"
import { isPrivateCharacter, type CalendarCharacter } from "@@/models/Characters"

const {
  character,
  to,
  withButton = false
} = defineProps<{
  character: CalendarCharacter
  to: string
  withButton?: boolean
}>()
const emit = defineEmits<{ see: [] }>()

const { locale } = useI18n()
const pronouns = computed(() => shownPronouns(character.pronouns, locale.value))
const dates = computed(() => cardDates(character))
const isModerated = computed(() => Boolean(character.moderation?.hiddenAt))
</script>

<template>
  <div class="grid gap-3.5" data-testid="character-mention-card">
    <div class="flex gap-3.5">
      <div class="w-16 shrink-0">
        <CharacterPortrait :image="character.portraitPath" />
      </div>
      <div class="grid min-w-0 content-start gap-1">
        <p class="leading-snug font-bold wrap-anywhere">{{ character.name }}</p>
        <p
          v-if="pronouns"
          class="text-caption wrap-anywhere text-muted-foreground"
          data-testid="character-card-pronouns"
        >
          <span class="sr-only">{{ $t("entity.character.pronouns") }}</span>
          {{ pronouns }}
        </p>
        <p v-if="character.description" class="text-caption wrap-anywhere">
          {{ character.description }}
        </p>
        <p v-if="dates" class="text-caption text-muted-foreground">
          {{ $t(`entity.character.${dates.key}`, dates.years) }}
        </p>
        <p
          v-if="isPrivateCharacter(character)"
          class="flex items-center gap-1.5 text-caption text-muted-foreground"
        >
          <PhEyeClosed size="16" class="shrink-0" />
          {{ $t("entity.character.onCalendar.private") }}
        </p>
        <p
          v-if="isModerated"
          class="flex items-center gap-1.5 text-caption font-medium text-destructive"
        >
          <PhEyeSlash size="16" weight="bold" class="shrink-0" />
          {{ $t("moderationNotice.hidden.character") }}
        </p>
      </div>
    </div>

    <UiButton v-if="withButton" as-child variant="outline" class="h-11 w-full">
      <NuxtLink :to @click="emit('see')">
        <PhUser size="18" />
        {{ $t("entity.character.onCalendar.see") }}
      </NuxtLink>
    </UiButton>
  </div>
</template>
