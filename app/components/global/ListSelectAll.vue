<script lang="ts" setup>
defineProps<{
  kind: "events" | "characters"
  label: string
  countText: string
  disabled?: boolean
}>()

const selected = defineModel<boolean | "indeterminate">({ required: true })

const checkboxLabel = useTemplateRef<HTMLElement>("checkboxLabel")

defineExpose({ focus: () => checkboxLabel.value?.querySelector("button")?.focus() })
</script>

<template>
  <div class="flex items-center gap-x-4 max-md:justify-between">
    <label
      ref="checkboxLabel"
      class="flex min-h-9 cursor-pointer items-center gap-2 pl-3.25 text-sm md:gap-2.5 md:pl-4.25"
      :class="{ 'pointer-events-none opacity-50': disabled }"
    >
      <UiCheckbox v-model="selected" :disabled :data-testid="`${kind}-select-all`" />
      {{ label }}
    </label>
    <p class="text-sm text-muted-foreground" aria-live="polite" :data-testid="`${kind}-count`">
      {{ countText }}
    </p>
  </div>
</template>
