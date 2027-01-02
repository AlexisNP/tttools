<script setup lang="ts">
import { PhPlus } from "@phosphor-icons/vue"

defineProps<{ label: string }>()
</script>

<template>
  <UiButton type="button" variant="outline" class="gap-1.5">
    <PhPlus size="18" />
    {{ label }}
  </UiButton>
</template>
