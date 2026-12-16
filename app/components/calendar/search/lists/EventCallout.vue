<script lang="ts" setup>
import type { RPGDate } from "@@/models/Date"
import type { CalendarEvent } from "@@/models/CalendarEvent"

import { PhHourglassMedium, PhAlarm, PhRepeat } from "@phosphor-icons/vue"

const props = defineProps<{
  /** The event as saved: a repeated one is shown as its next occurrence */
  event: CalendarEvent
}>()

defineEmits<{
  "query:date-jump": [payload: RPGDate]
}>()

const { getRelativeString, getDurationString, getFormattedDateTitle, nearestOccurrence } =
  useCalendar()
const { defaultDate } = storeToRefs(useCalendar())
const { describeRule, describeOccurrence } = useRepeatText()

// Next occurrence from today (the event itself when it does not repeat)
const shown = computed(() => nearestOccurrence(props.event))

const dateDifference = computed<string>(() =>
  getRelativeString(defaultDate.value, shown.value.startDate)
)
const dateDuration = computed<string | null>(() =>
  shown.value.endDate ? getDurationString(shown.value.startDate, shown.value.endDate) : null
)
const repeatText = computed<string | null>(() =>
  props.event.repeat
    ? `${describeRule(props.event.repeat)} · ${describeOccurrence(props.event, shown.value.occurrence)}`
    : null
)
</script>

<template>
  <CalendarEventCard as="button" :event @click="$emit('query:date-jump', shown.startDate)">
    <template #date>
      <template v-if="!shown.endDate">
        <p class="font-semibold text-sm opacity-75">
          {{ getFormattedDateTitle(shown.startDate, true) }}
        </p>
      </template>
      <template v-else>
        <p class="font-semibold text-sm opacity-75">
          {{
            $t("entity.calendar.date.fromTo", {
              startDate: getFormattedDateTitle(shown.startDate, true),
              endDate: getFormattedDateTitle(shown.endDate, true)
            })
          }}
        </p>
      </template>
    </template>

    <template #meta>
      <p class="w-fit text-xs md:text-sm italic opacity-75 flex items-center gap-1">
        <PhAlarm size="16" weight="fill" /> {{ dateDifference }}
      </p>
      <template v-if="dateDuration">
        <p class="w-fit text-xs md:text-sm italic opacity-75 flex items-center gap-1">
          <PhHourglassMedium size="16" weight="fill" />
          {{ $t("entity.calendar.date.while", { duration: dateDuration }) }}
        </p>
      </template>
      <p
        v-if="repeatText"
        class="w-fit text-xs md:text-sm italic opacity-75 flex items-center gap-1"
      >
        <PhRepeat size="16" weight="bold" /> {{ repeatText }}
      </p>
    </template>
  </CalendarEventCard>
</template>
