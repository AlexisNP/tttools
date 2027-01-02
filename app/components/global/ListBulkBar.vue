<script lang="ts" setup>
import { PhPencilSimple } from "@phosphor-icons/vue"

defineProps<{
  kind: "events" | "characters"
  regionLabel: string
  selectedText: string
  clearText: string
  editText: string
  editShortText?: string
}>()

const emit = defineEmits<{ clear: []; edit: [] }>()
</script>

<template>
  <div
    role="region"
    class="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-popover-border bg-popover p-3 shadow-overlay md:bottom-6 md:px-4"
    :aria-label="regionLabel"
    :data-testid="`${kind}-bulk-bar`"
  >
    <p class="flex-1 font-medium" aria-live="polite" :data-testid="`${kind}-selected`">
      {{ selectedText }}
    </p>
    <UiButton
      variant="ghost"
      class="max-md:h-9 max-md:px-2"
      :data-testid="`${kind}-clear-selection`"
      @click="emit('clear')"
    >
      {{ clearText }}
    </UiButton>
    <div class="flex gap-2 max-md:w-full">
      <slot name="actions" />
      <UiButton
        class="gap-1.5 max-md:flex-auto"
        :data-testid="`${kind}-bulk-edit`"
        @click="emit('edit')"
      >
        <PhPencilSimple size="16" aria-hidden="true" />
        <span v-if="editShortText" class="md:hidden">{{ editShortText }}</span>
        <span :class="{ 'max-md:hidden': editShortText }">{{ editText }}</span>
      </UiButton>
    </div>
  </div>
</template>
