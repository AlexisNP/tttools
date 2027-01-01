<script lang="ts" setup>
import type { CalendarEvent } from "@@/models/CalendarEvent"

const SHOWN_MAX = 5

const { events } = defineProps<{ events: CalendarEvent[]; testId: string }>()

const { t } = useI18n()

const shown = computed(() => events.slice(0, SHOWN_MAX))
const otherCount = computed(() => events.length - shown.value.length)
</script>

<template>
  <div class="grid min-w-0 gap-1">
    <ul class="grid min-w-0 gap-1" :data-testid="`${testId}-list`">
      <li v-for="event in shown" :key="event.id" class="min-w-0">
        <CalendarEventTile :event />
      </li>
    </ul>
    <p v-if="otherCount" class="text-sm text-muted-foreground" :data-testid="`${testId}-others`">
      {{ t("entity.calendar.events.bulk.others", { count: otherCount }, otherCount) }}
    </p>
  </div>
</template>
