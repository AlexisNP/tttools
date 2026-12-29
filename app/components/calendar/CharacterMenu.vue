<script lang="ts" setup>
import { PhPencilSimple, PhPlant, PhSkull, PhUser } from "@phosphor-icons/vue"
import type { CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import { isCalendarDate } from "#shared/utils/calendar"
import { clickable, focusRing } from "@/lib/interactive"
import { cn } from "@/lib/utils"

const { character, variant = "thumbnail" } = defineProps<{
  character: CalendarCharacter
  variant?: "page" | "thumbnail"
}>()
const emit = defineEmits<{ go: [] }>()

const { t } = useI18n()
const { characterLink, formatBareDate, jumpToDate } = useCalendar()
const { frame, isReadOnly } = storeToRefs(useCalendar())

const button = useTemplateRef<HTMLButtonElement>("button")
const buttonId = useId()
const menuId = useId()
const isOpen = ref(false)
const isUsed = ref(false)

function open() {
  isUsed.value = true
  isOpen.value = true
}
function focusButton(event: Event) {
  event.preventDefault()
  button.value?.focus()
}

const page = computed(() => {
  const path = characterLink(character)
  return isReadOnly.value
    ? { to: path, icon: PhUser, label: t("entity.character.onCalendar.see") }
    : {
        to: { path, query: { edit: 1 } },
        icon: PhPencilSimple,
        label: t("entity.character.edit")
      }
})

const dates = computed(() =>
  [
    { key: "birth", date: character.birth, icon: PhPlant, label: "goToBirth" },
    { key: "death", date: character.death, icon: PhSkull, label: "goToDeath" }
  ].flatMap(({ date, ...line }) =>
    date && isCalendarDate(date, frame.value) ? [{ ...line, date }] : []
  )
)

function goTo(date: RPGDate) {
  jumpToDate(date)
  emit("go")
}
</script>

<template>
  <button
    :id="buttonId"
    ref="button"
    type="button"
    :class="
      cn(
        'group block',
        clickable,
        focusRing,
        variant === 'page'
          ? 'w-full rounded-lg'
          : 'relative shrink-0 rounded-sm after:absolute after:-inset-1.5'
      )
    "
    :aria-label="$t('entity.character.actions', { name: character.name })"
    aria-haspopup="menu"
    :aria-expanded="isOpen"
    :aria-controls="isOpen ? menuId : undefined"
    :data-state="isOpen ? 'open' : 'closed'"
    data-testid="character-menu"
    @focus="isUsed = true"
    @click="open"
    @keydown.down.prevent="open"
  >
    <CharacterPortrait
      :image="character.portraitPath"
      :variant
      class="transition-colors group-hover:border-foreground group-hover:ring-1 group-hover:ring-foreground group-data-[state=open]:border-foreground group-data-[state=open]:ring-1 group-data-[state=open]:ring-foreground"
    />
  </button>

  <UiDropdownMenu v-if="isUsed" v-model:open="isOpen">
    <UiDropdownMenuContent
      :id="menuId"
      :aria-labelledby="buttonId"
      :reference="button ?? undefined"
      align="start"
      class="min-w-52"
      :collision-padding="20"
      @close-auto-focus="focusButton"
    >
      <UiDropdownMenuItem as-child class="gap-2.5" @select="emit('go')">
        <NuxtLink :to="page.to" data-testid="character-menu-page">
          <component :is="page.icon" size="18" class="shrink-0" />
          {{ page.label }}
        </NuxtLink>
      </UiDropdownMenuItem>
      <UiDropdownMenuItem
        v-for="{ key, date, icon, label } in dates"
        :key
        class="items-start gap-2.5"
        :data-testid="`character-menu-${key}`"
        @select="goTo(date)"
      >
        <component :is="icon" size="18" weight="fill" class="mt-0.5 shrink-0" />
        <span class="grid">
          {{ $t(`entity.character.onCalendar.${label}`) }}
          <span class="text-xs text-muted-foreground">{{ formatBareDate(date) }}</span>
        </span>
      </UiDropdownMenuItem>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
