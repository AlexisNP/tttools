<script setup lang="ts">
import { PhWarningCircle } from "@phosphor-icons/vue"

/** A field's error message. Give the field `aria-invalid` and `aria-describedby` set to `id`. */
defineProps<{ id?: string }>()
</script>

<template>
  <p :id class="flex items-start gap-1.5 text-caption text-destructive">
    <PhWarningCircle size="16" weight="bold" class="mt-0.5 shrink-0" aria-hidden="true" />
    <span>{{ $t("ui.field.errorPrefix") }} <slot /></span>
  </p>
</template>
