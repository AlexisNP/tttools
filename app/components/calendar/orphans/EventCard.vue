<script lang="ts" setup>
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { brokenEventIssue, orphanedEventIssue } from "#shared/utils/calendar"

import { PhCalendarCheck, PhRepeat, PhTrash, PhWarning } from "@phosphor-icons/vue"

/**
 * An event of the orphaned events page: its dates as they are stored, why they no longer work,
 * and the buttons to move (or fix) it, or delete it
 */
const props = defineProps<{
  event: CalendarEvent
  /** Orphaned: its dates no longer exist. Broken: they exist, but no longer fit together. */
  kind: "orphaned" | "broken"
}>()

const { t } = useI18n()
const { formatBareDate, salvageEvent, deleteListedEvent } = useCalendar()
const { frame } = storeToRefs(useCalendar())
const { describeRule } = useRepeatText()

const startDate = computed(() =>
  formatBareDate(props.event.startDate, props.event.removedMonths?.startDate)
)
const endDate = computed(() =>
  props.event.endDate
    ? formatBareDate(props.event.endDate, props.event.removedMonths?.endDate)
    : null
)

const dates = computed(() => {
  if (props.kind === "orphaned") {
    return endDate.value
      ? t("entity.calendar.orphans.wasFromTo", {
          startDate: startDate.value,
          endDate: endDate.value
        })
      : t("entity.calendar.orphans.wasOn", { date: startDate.value })
  }
  return endDate.value
    ? t("entity.calendar.date.fromTo", { startDate: startDate.value, endDate: endDate.value })
    : t("entity.calendar.orphans.isOn", { date: startDate.value })
})

/** Why its dates no longer work: the first issue found */
const reason = computed(() => {
  if (props.kind === "orphaned") {
    const issue = orphanedEventIssue(props.event, frame.value)
    return issue ? t(`entity.calendar.orphans.reasons.${issue.code}`) : null
  }
  const issue = brokenEventIssue(props.event, frame.value)
  return issue ? t(`entity.calendar.event.editErrors.${issue.field}_${issue.code}`) : null
})
</script>

<template>
  <CalendarEventCard as="article" :event :data-testid="`orphan-${event.id}`">
    <template #date>
      <p class="font-semibold text-sm opacity-75" data-testid="orphan-old-date">{{ dates }}</p>
      <p v-if="reason" class="mt-0.5 flex items-start gap-1 text-sm" data-testid="orphan-reason">
        <PhWarning size="16" class="shrink-0 mt-0.5 text-amber-500" aria-hidden="true" />
        {{ reason }}
      </p>
    </template>

    <template v-if="event.repeat" #meta>
      <p class="w-fit text-xs md:text-sm italic opacity-75 flex items-center gap-1">
        <PhRepeat size="16" weight="bold" /> {{ describeRule(event.repeat) }}
      </p>
    </template>

    <template #actions>
      <UiButton
        variant="outline"
        size="sm"
        class="gap-1.5"
        data-testid="orphan-move"
        @click="salvageEvent(event)"
      >
        <PhCalendarCheck size="16" aria-hidden="true" />
        {{
          kind === "orphaned" ? t("entity.calendar.orphans.move") : t("entity.calendar.orphans.fix")
        }}
      </UiButton>
      <UiButton
        variant="outline-destructive"
        size="sm"
        class="gap-1.5"
        data-testid="orphan-delete"
        @click="deleteListedEvent(event)"
      >
        <PhTrash size="16" aria-hidden="true" />
        {{ t("entity.calendar.orphans.delete") }}
      </UiButton>
    </template>
  </CalendarEventCard>
</template>
