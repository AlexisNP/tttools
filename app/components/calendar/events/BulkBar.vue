<script lang="ts" setup>
import { PhPencilSimple } from "@phosphor-icons/vue"

defineProps<{ count: number }>()

const emit = defineEmits<{ clear: []; edit: [] }>()

const { t } = useI18n()
</script>

<template>
  <div
    role="region"
    class="sticky bottom-3 z-10 mt-6 flex flex-wrap items-center gap-2 rounded-lg border border-popover-border bg-popover p-3 shadow-overlay md:bottom-6 md:px-4"
    :aria-label="t('entity.calendar.events.bulk.region')"
    data-testid="events-bulk-bar"
  >
    <p class="flex-1 font-medium" aria-live="polite" data-testid="events-selected">
      {{ t("entity.calendar.events.selected", { count }, count) }}
    </p>
    <UiButton
      variant="ghost"
      class="max-md:h-9 max-md:px-2"
      data-testid="events-clear-selection"
      @click="emit('clear')"
    >
      {{ t("entity.calendar.events.clear") }}
    </UiButton>
    <UiButton class="gap-1.5 max-md:w-full" data-testid="events-bulk-edit" @click="emit('edit')">
      <PhPencilSimple size="16" aria-hidden="true" />
      {{ t("entity.calendar.events.bulk.title", { count }, count) }}
    </UiButton>
  </div>
</template>
