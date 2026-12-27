<script lang="ts" setup>
import { PhCake, PhEyeSlash, PhPlant, PhSkull } from "@phosphor-icons/vue"
import type { CalendarCharacter } from "@@/models/Characters"
import { isPrivateCharacterDate, type CharacterDate } from "#shared/utils/calendar"

const { character, date } = defineProps<{
  character: CalendarCharacter
  date: CharacterDate
}>()

const button = useTemplateRef<HTMLButtonElement>("button")
const { toggleCharacterDetails } = useCalendar()
const { isEventDetailsOpen, detailsAnchor } = storeToRefs(useCalendar())
const isOpen = computed(
  () => isEventDetailsOpen.value && Boolean(button.value) && detailsAnchor.value === button.value
)

const icons = { birth: PhPlant, birthday: PhCake, death: PhSkull }

const isModerated = computed(() => Boolean(character.moderation?.hiddenAt))
const isPrivate = computed(() => isPrivateCharacterDate(character, date.kind))
</script>

<template>
  <button
    ref="button"
    type="button"
    aria-haspopup="dialog"
    :aria-expanded="isOpen"
    :data-state="isOpen ? 'open' : 'closed'"
    class="event-button element-character text-2xs md:text-xs font-medium h-6 px-0.75 md:px-2 flex w-full min-w-0 items-center gap-0.75 md:gap-1.25 text-left rounded-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring grain"
    :class="{ 'is-hidden': isPrivate && !isModerated, 'is-moderated': isModerated }"
    :data-kind="date.kind"
    data-testid="character-date"
    @click="toggleCharacterDetails({ character, date }, button!)"
  >
    <component
      :is="isModerated ? PhEyeSlash : icons[date.kind]"
      :weight="isModerated ? 'bold' : 'fill'"
      class="size-3 md:size-3.5 shrink-0"
      aria-hidden="true"
    />
    <span v-if="date.kind === 'birthday'" class="sr-only">
      {{ $t("entity.character.onCalendar.birthdayOf") }}
    </span>
    <span class="truncate leading-5">
      {{
        $t(`entity.character.onCalendar.${date.kind}`, { name: character.name, age: date.age ?? 0 })
      }}
    </span>
    <span v-if="isModerated" class="sr-only">{{ $t("moderationNotice.hidden.event") }}</span>
  </button>
</template>
