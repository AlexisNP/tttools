<script lang="ts" setup>
import { PhX } from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Character } from "@@/models/Characters"

defineProps<{
  open: boolean
  character: Character
  calendars: Calendar[]
}>()

const emit = defineEmits<{ saved: []; close: []; closed: [event: Event] }>()
</script>

<template>
  <UiAlertDialog :open>
    <UiAlertDialogContent
      class="max-w-2xl"
      @close-auto-focus="(event: Event) => emit('closed', event)"
    >
      <UiAlertDialogTitle class="pr-10 text-2xl wrap-anywhere">
        {{ $t("entity.character.editTitle", { name: character.name }) }}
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

      <CharacterFormDetails :character :calendars @saved="emit('saved')" @cancel="emit('close')" />
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
