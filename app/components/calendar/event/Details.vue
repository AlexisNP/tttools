<script lang="ts" setup>
import { cn } from "@/lib/utils"
import type { RPGDate } from "@@/models/Date"
import { seriesOf, type CalendarEvent, type CalendarEventOccurrence } from "@@/models/CalendarEvent"
import { isPrivateEvent } from "@@/models/Category"
import { useCalendar } from "@/stores/CalendarStore"

import {
  PhHourglassMedium,
  PhAlarm,
  PhHourglassHigh,
  PhHourglassLow,
  PhMapPinArea,
  PhDotsThreeOutlineVertical,
  PhEye,
  PhFlag,
  PhRepeat,
  PhClockCounterClockwise
} from "@phosphor-icons/vue"
import type { CollisionPadding } from "@@/models/Popover"

const {
  getFormattedDateTitle,
  jumpToDate,
  getRelativeString,
  getDurationString,
  revealEditEventModal,
  revealDeleteEventModal,
  setReviewRequested
} = useCalendar()
const { lastActiveEvent, isReadOnly, defaultDate, activeCalendar } = storeToRefs(useCalendar())

const props = defineProps<{
  /** The occurrence clicked (or an event, as its own first occurrence) */
  event: CalendarEvent & Partial<Pick<CalendarEventOccurrence, "occurrence">>
  /** Side on large screens, picked from the room around the event */
  side?: PopoverSide
}>()

const { isLg } = useScreen()
const collisionPadLg: CollisionPadding = {
  top: 50,
  bottom: 50,
  left: 50,
  right: 50
}
/** On small screens; its sides are also in the popover's max width */
const collisionPad: CollisionPadding = {
  top: 80,
  bottom: 80,
  left: 12.5,
  right: 12.5
}

// Ref for the popover
const eventDetails = ref<HTMLElement>()

const emit = defineEmits(["query:close-popover"])

const dateDifference = computed<string>(() =>
  getRelativeString(defaultDate.value, props.event.startDate)
)
const dateDuration = computed<string | null>(() =>
  props.event.endDate ? getDurationString(props.event.startDate, props.event.endDate) : null
)

/**
 * Repeated events: the rule in words ("Every 2 months, 12 times") and which occurrence this is
 */
const series = computed(() => seriesOf(props.event))
const moderation = computed(() => series.value.moderation)
const occurrenceNumber = computed(() => (props.event.occurrence ?? 0) + 1)

/** Only game masters see it: it is hidden, or its category is */
const isPrivate = computed(() => isPrivateEvent(props.event))

const { describeRule, describeOccurrence } = useRepeatText()
const repeatText = computed<string | null>(() =>
  series.value.repeat ? describeRule(series.value.repeat) : null
)
const occurrenceText = computed<string>(() =>
  describeOccurrence(series.value, occurrenceNumber.value - 1)
)

function handleJumpToDate(date: RPGDate) {
  jumpToDate(date)
  emit("query:close-popover")
}

function focusPopover(event: Event) {
  if (!isReadOnly.value) return
  event.preventDefault()
  ;(event.target as HTMLElement | null)?.focus({ preventScroll: true })
}

/**
 * Edit event
 */
const commandMenuOpened = ref(false)

function deployEditModal() {
  lastActiveEvent.value = structuredClone(toRaw(seriesOf(props.event)))
  revealEditEventModal()
  commandMenuOpened.value = false
  emit("query:close-popover")
}

/**
 * Confirm event deletion
 */
function deployDeleteModal() {
  lastActiveEvent.value = structuredClone(toRaw(seriesOf(props.event)))
  revealDeleteEventModal()
  commandMenuOpened.value = false
  emit("query:close-popover")
}
</script>

<template>
  <!-- No wider than the screen less the collision padding (12.5px a side): wider, it would
  overflow phones, as the padding keeps it from the left edge -->
  <UiPopoverContent
    class="max-w-[calc(100vw-25px)] w-96 event-popover grain"
    :align="'center'"
    :align-offset="isLg ? 50 : 25"
    :side-offset="8"
    :side="isLg ? (side ?? 'left') : 'top'"
    :collision-padding="isLg ? collisionPadLg : collisionPad"
    :class="cn(event.category ? `element-${event.category.color}` : '')"
    @focus-outside.prevent
    @open-auto-focus="focusPopover"
  >
    <div ref="eventDetails" class="grid gap-1">
      <header class="pr-12">
        <div class="mb-2 max-h-24 overflow-y-auto text-lg font-semibold">
          {{ event.title }}
        </div>

        <div class="mb-1">
          <template v-if="!event.endDate">
            <p class="font-semibold">{{ getFormattedDateTitle(event.startDate, true) }}</p>
          </template>
          <template v-else>
            <p class="font-semibold">
              {{
                $t("entity.calendar.date.fromTo", {
                  startDate: getFormattedDateTitle(event.startDate, true),
                  endDate: getFormattedDateTitle(event.endDate, true)
                })
              }}
            </p>
          </template>
        </div>
      </header>

      <ModerationNotice
        v-if="!isReadOnly && event.id && moderation?.hiddenAt"
        target="event"
        :target-id="event.id"
        :moderation
        class="mb-2"
        @requested="(at) => event.id && setReviewRequested('event', event.id, at)"
      />

      <div class="mb-1 space-y-1">
        <template v-if="event.location">
          <div class="text-sm italic flex items-center gap-1">
            <div>
              <PhMapPinArea size="16" weight="fill" />
            </div>
            <p class="max-h-12 overflow-y-auto">{{ event.location }}</p>
          </div>
        </template>
        <div class="text-sm italic flex items-center gap-1">
          <div>
            <PhAlarm size="16" weight="fill" />
          </div>
          <p>{{ dateDifference }}</p>
        </div>
        <template v-if="dateDuration">
          <div class="text-sm italic flex items-center gap-1">
            <div>
              <PhHourglassMedium size="16" weight="fill" />
            </div>
            <p>{{ $t("entity.calendar.date.while", { duration: dateDuration }) }}</p>
          </div>
        </template>
        <template v-if="repeatText">
          <div class="text-sm italic flex items-center gap-1">
            <div>
              <PhRepeat size="16" weight="bold" />
            </div>
            <p>
              {{ repeatText }}
              <span class="not-italic whitespace-nowrap">· {{ occurrenceText }}</span>
            </p>
          </div>
        </template>
      </div>

      <template v-if="event.category || event.secondaryCategories">
        <ul class="flex gap-1">
          <li v-if="event.category">
            <UiBadge class="border-current font-bold text-inherit lowercase" variant="outline">
              {{ event.category?.name }}
            </UiBadge>
          </li>

          <li v-for="cat in event.secondaryCategories" :key="cat.id">
            <UiBadge class="border-current text-inherit lowercase" variant="outline">
              {{ cat.name }}
            </UiBadge>
          </li>
        </ul>
      </template>

      <template v-if="event.description">
        <hr class="border-border mt-2" />

        <div class="max-h-48 overflow-y-auto mt-2 pb-1 text-sm">
          <RichText class="content" :html="event.description" />
        </div>
      </template>
    </div>

    <menu v-if="!isReadOnly" class="absolute top-4 right-4" :class="cn({ 'top-6': isPrivate })">
      <UiPopover v-model:open="commandMenuOpened">
        <UiPopoverTrigger as-child>
          <UiButton
            size="icon-xs"
            variant="outline"
            :aria-label="$t('entity.calendar.event.actions')"
            class="border-current/30 hover:bg-current/15 active:bg-current/30"
          >
            <PhDotsThreeOutlineVertical size="14" weight="fill" />
          </UiButton>
        </UiPopoverTrigger>
        <UiPopoverContent class="w-fit p-0" align="start" side="right" :collision-padding="20">
          <UiCommand>
            <UiCommandList>
              <UiCommandGroup>
                <UiCommandItem value="edit-event" @select="deployEditModal">
                  {{ $t("ui.action.edit") }}
                </UiCommandItem>
                <UiCommandItem value="delete-event" @select="deployDeleteModal">
                  {{ $t("ui.action.delete") }}
                </UiCommandItem>
              </UiCommandGroup>
            </UiCommandList>
          </UiCommand>
        </UiPopoverContent>
      </UiPopover>
    </menu>

    <menu v-else-if="event.id && activeCalendar" class="absolute top-4 right-4">
      <UiTooltipProvider :delay-duration="250">
        <UiTooltip>
          <UiTooltipTrigger as-child>
            <ModerationReportButton
              size="icon-xs"
              variant="outline"
              class="border-current/30 hover:bg-current/15 active:bg-current/30"
              :aria-label="$t('report.entry.event')"
              :item="{
                target: 'event',
                targetId: event.id,
                name: event.title,
                calendarName: activeCalendar.name
              }"
              @open="emit('query:close-popover')"
            >
              <PhFlag size="14" weight="bold" aria-hidden="true" />
            </ModerationReportButton>
          </UiTooltipTrigger>
          <UiTooltipContent>{{ $t("report.entry.event") }}</UiTooltipContent>
        </UiTooltip>
      </UiTooltipProvider>
    </menu>

    <nav v-if="event.endDate || occurrenceNumber > 1" class="mt-2 flex gap-2">
      <UiBadge v-if="occurrenceNumber > 1" as-child>
        <button
          class="flex gap-1 cursor-pointer"
          :title="$t('entity.calendar.event.repeat.gotoFirst')"
          @click="handleJumpToDate(series.startDate)"
        >
          <PhClockCounterClockwise size="16" weight="bold" />
          {{ $t("entity.calendar.event.repeat.first") }}
        </button>
      </UiBadge>
      <template v-if="event.endDate">
        <UiBadge as-child>
          <button
            class="flex gap-1 cursor-pointer"
            :title="$t('entity.calendar.event.gotoStart')"
            @click="handleJumpToDate(event.startDate!)"
          >
            <PhHourglassHigh size="16" weight="fill" /> {{ $t("entity.calendar.event.isStart") }}
          </button>
        </UiBadge>
        <UiBadge as-child>
          <button
            class="flex gap-1 cursor-pointer"
            :title="$t('entity.calendar.event.gotoEnd')"
            @click="handleJumpToDate(event.endDate!)"
          >
            <PhHourglassLow size="16" weight="fill" /> {{ $t("entity.calendar.event.isEnd") }}
          </button>
        </UiBadge>
      </template>
    </nav>

    <UiTooltipProvider v-if="isPrivate" :delay-duration="250">
      <UiTooltip>
        <UiTooltipTrigger as-child>
          <UiBadge class="absolute -top-2 right-2 flex gap-1">
            <PhEye size="16" weight="fill" /> {{ $t("entity.calendar.event.isHidden") }}
          </UiBadge>
        </UiTooltipTrigger>
        <UiTooltipContent>
          <p data-testid="private-reason">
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
  </UiPopoverContent>
</template>
