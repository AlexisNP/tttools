<script lang="ts" setup>
import { PhX } from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Character } from "@@/models/Characters"
import type { World } from "@@/models/World"

defineProps<{
  open: boolean
  character?: Character
  world: World
  calendars: Calendar[]
}>()

const emit = defineEmits<{ saved: [id: number]; close: []; closed: [event: Event] }>()
</script>

<template>
  <UiAlertDialog :open>
    <UiAlertDialogContent
      class="max-w-2xl"
      @close-auto-focus="(event: Event) => emit('closed', event)"
    >
      <UiAlertDialogTitle class="pr-10 text-2xl wrap-anywhere">
        {{
          character
            ? $t("entity.character.editTitle", { name: character.name })
            : $t("entity.character.new")
        }}
      </UiAlertDialogTitle>
      <UiAlertDialogDescription class="sr-only">
        {{ $t("entity.character.editHelp") }}
      </UiAlertDialogDescription>

      <UiButton
        type="button"
        size="icon"
        variant="ghost"
        class="absolute top-4 right-4"
        :title="$t('ui.action.close')"
        :aria-label="$t('ui.action.close')"
        @click="emit('close')"
      >
        <PhX size="20" />
      </UiButton>

      <CharacterFormDetails
        :character
        :world
        :calendars
        @saved="(id) => emit('saved', id)"
        @cancel="emit('close')"
      />
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
