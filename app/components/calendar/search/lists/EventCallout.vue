<script lang="ts" setup>
import { cn } from "@/lib/utils"
import type { RPGDate } from "@@/models/Date"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isPrivateEvent } from "@@/models/Category"

import {
  PhArrowSquareOut,
  PhHourglassMedium,
  PhAlarm,
  PhMapPinArea,
  PhEye,
  PhRepeat
} from "@phosphor-icons/vue"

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

/** Only game masters see it: it is hidden, or its category is */
const isPrivate = computed(() => isPrivateEvent(props.event))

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
  <button
    class="event-callout group relative block w-full text-left py-2 px-3 md:py-3 md:px-4 cursor-pointer transition-colors"
    :class="
      cn(event.category ? `element-${event.category.color}` : '', {
        'pt-4 is-hidden': isPrivate
      })
    "
    @click="$emit('query:date-jump', shown.startDate)"
  >
    <div class="flex gap-2 items-center mb-1">
      <h2 class="font-semibold md:font-bold md:text-lg underline-offset-4 group-hover:underline">
        {{ event.title }}
      </h2>
      <div v-if="event.wiki">
        <UiButton variant="link" size="xs" as-child class="text-inherit">
          <a :href="event.wiki" target="_blank">
            Wiki
            <PhArrowSquareOut size="16" weight="fill" />
          </a>
        </UiButton>
      </div>
    </div>

    <div class="flex gap-2 items-center justify-between mb-2 md:mb-1">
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
      <div v-if="isPrivate" class="flex justify-end">
        <UiTooltipProvider :delay-duration="250">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiBadge class="flex gap-1">
                <PhEye size="16" weight="fill" /> {{ $t("entity.calendar.event.isHidden") }}
              </UiBadge>
            </UiTooltipTrigger>
            <UiTooltipContent>
              <p>
                {{
                  event.hidden
                    ? $t("entity.calendar.event.hiddenTooltip")
                    : $t("entity.calendar.event.hiddenByCategoryTooltip", {
                        category: event.category?.name
                      })
                }}
              </p>
            </UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>
      </div>
    </div>

    <div class="mb-1 flex gap-x-2 items-center">
      <template v-if="event.location">
        <p class="w-fit text-xs md:text-sm italic opacity-75 flex items-center gap-1">
          <PhMapPinArea size="16" weight="fill" /> {{ event.location }}
        </p>
      </template>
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
    </div>

    <div v-if="event.category || event.secondaryCategories" class="absolute top-3 right-4">
      <ul class="flex gap-1">
        <li v-if="event.category">
          <UiBadge
            class="mix-blend-luminosity font-bold bg-gray-300 dark:bg-gray-800 lowercase"
            variant="secondary"
          >
            {{ event.category?.name }}
          </UiBadge>
        </li>

        <li v-for="cat in event.secondaryCategories" :key="cat.id">
          <UiBadge
            class="mix-blend-luminosity bg-gray-300 dark:bg-gray-800 lowercase"
            variant="secondary"
          >
            {{ cat.name }}
          </UiBadge>
        </li>
      </ul>
    </div>

    <div v-if="event.description" class="text-xs md:text-sm">
      <hr class="my-3 md:my-2 border-white opacity-50" />
      <RichText class="content-editor opacity-75" :html="event.description" />
    </div>
  </button>
</template>
