<script lang="ts" setup>
import {
  PhCake,
  PhClockCounterClockwise,
  PhEyeClosed,
  PhEyeSlash,
  PhPlant,
  PhSkull,
  PhUser
} from "@phosphor-icons/vue"
import { isPrivateCharacter, type CalendarCharacter } from "@@/models/Characters"
import { isPrivateCharacterDate, type CharacterDate } from "#shared/utils/calendar"

const { character, date } = defineProps<{
  character: CalendarCharacter
  date: CharacterDate
  side?: PopoverSide
}>()
const emit = defineEmits<{ "query:close-popover": [] }>()

const { t, locale } = useI18n()
const { getFormattedDateTitle, getRelativeString, jumpToDate, characterLink } = useCalendar()
const { defaultDate } = storeToRefs(useCalendar())

const icons = { birth: PhPlant, birthday: PhCake, death: PhSkull }

const kind = computed(() => {
  const count = date.kind === "death" ? characterAge(character, date.date) : date.age
  return count === null || count === undefined
    ? t(`entity.character.onCalendar.kind.${date.kind}`)
    : t(`entity.character.onCalendar.kind.${date.kind}Age`, { count }, count)
})
const pronouns = computed(() => shownPronouns(character.pronouns, locale.value))
const isModerated = computed(() => Boolean(character.moderation?.hiddenAt))
const link = computed(() => characterLink(character))

function goToBirth() {
  jumpToDate(character.birth!)
  emit("query:close-popover")
}
</script>

<template>
  <CalendarEventDetailsContent
    :side
    :aria-label="character.name"
    data-testid="character-date-details"
  >
    <div class="grid gap-3.5">
      <div class="flex gap-3.5">
        <div class="w-18 shrink-0">
          <CalendarCharacterMenu :character variant="page" @go="emit('query:close-popover')" />
        </div>
        <div class="grid min-w-0 content-start gap-0.5">
          <h2 class="text-lg leading-snug font-semibold wrap-anywhere">
            {{ character.name }}
          </h2>
          <p
            v-if="pronouns"
            class="text-caption wrap-anywhere text-muted-foreground"
            data-testid="character-card-pronouns"
          >
            <span class="sr-only">{{ $t("entity.character.pronouns") }}</span>
            {{ pronouns }}
          </p>
          <p class="flex items-center gap-1.5 text-sm font-medium">
            <component :is="icons[date.kind]" size="16" weight="fill" class="shrink-0" />
            {{ kind }}
          </p>
          <p class="text-sm font-medium">{{ getFormattedDateTitle(date.date, true) }}</p>
          <p class="text-caption text-muted-foreground">
            {{ getRelativeString(defaultDate, date.date) }}
          </p>
        </div>
      </div>

      <p v-if="isModerated" class="flex items-center gap-1.5 text-sm font-medium text-destructive">
        <PhEyeSlash size="16" weight="bold" class="shrink-0" />
        {{ $t("moderationNotice.hidden.character") }}
      </p>

      <p v-if="character.description" class="text-sm wrap-anywhere">{{ character.description }}</p>

      <div class="flex flex-wrap gap-2">
        <UiButton as-child size="sm" variant="outline">
          <NuxtLink :to="link" @click="emit('query:close-popover')">
            <PhUser size="16" />
            {{ $t("entity.character.onCalendar.see") }}
          </NuxtLink>
        </UiButton>
        <UiButton v-if="date.kind === 'birthday'" size="sm" variant="ghost" @click="goToBirth">
          <PhClockCounterClockwise size="16" />
          {{ $t("entity.character.onCalendar.goToBirth") }}
        </UiButton>
      </div>
    </div>

    <template v-if="isPrivateCharacterDate(character, date.kind)" #corner>
      <UiBadge class="absolute -top-2 right-2 flex gap-1" data-testid="character-date-private">
        <PhEyeClosed size="16" weight="bold" />
        {{
          isPrivateCharacter(character)
            ? $t("entity.character.onCalendar.private")
            : $t("entity.character.dates.hidden")
        }}
      </UiBadge>
    </template>
  </CalendarEventDetailsContent>
</template>
