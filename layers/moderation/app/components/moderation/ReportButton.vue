<script lang="ts" setup>
import type { ReportItem } from "../../composables/useModeration"

const props = defineProps<{ item: ReportItem }>()

const emit = defineEmits<{ open: [] }>()

const { openReport } = useModeration()

function report() {
  emit("open")
  openReport(props.item)
}
</script>

<template>
  <UiButton :data-testid="`report-${item.target}`" @click="report">
    <slot />
  </UiButton>
</template>
