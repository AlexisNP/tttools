<script lang="ts" setup>
import { PhListChecks } from "@phosphor-icons/vue"

const { t } = useI18n()
const { activeCalendar, orphanedEvents, brokenEvents } = storeToRefs(useCalendar())

const toFix = computed(() => orphanedEvents.value.length + brokenEvents.value.length)
const label = computed(() =>
  toFix.value > 0
    ? t("entity.calendar.events.openToFix", { count: toFix.value }, toFix.value)
    : undefined
)
</script>

<template>
  <UiButton
    v-if="activeCalendar"
    variant="outline"
    size="xs"
    class="gap-1.5"
    as-child
    :aria-label="label"
    data-testid="calendar-manage-events"
  >
    <NuxtLink :to="`/my/calendars/${activeCalendar.id}/events`">
      <PhListChecks size="16" aria-hidden="true" />
      <span class="inline-flex items-center">
        {{ t("entity.calendar.events.open") }}
        <CountBadge v-if="toFix > 0" :count="toFix" inline />
      </span>
    </NuxtLink>
  </UiButton>
</template>
