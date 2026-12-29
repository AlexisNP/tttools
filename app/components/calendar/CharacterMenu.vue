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
  <UiDropdownMenu>
    <UiDropdownMenuTrigger as-child>
      <button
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
        data-testid="character-menu"
      >
        <CharacterPortrait
          :image="character.portraitPath"
          :variant
          class="transition-colors group-hover:border-foreground group-hover:ring-1 group-hover:ring-foreground group-data-[state=open]:border-foreground group-data-[state=open]:ring-1 group-data-[state=open]:ring-foreground"
        />
      </button>
    </UiDropdownMenuTrigger>

    <UiDropdownMenuContent align="start" class="min-w-52" :collision-padding="20">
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
