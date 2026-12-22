<script lang="ts" setup>
import type { RPGDate } from "@@/models/Date"
import type { Season } from "@@/models/Season"
import { PhLeaf } from "@phosphor-icons/vue"
import { storeToRefs } from "pinia"
import { computed, ref } from "vue"

import { useToast } from "@/components/ui/toast"
import type { APIError } from "@@/models/Errors"
import { ToastLifetime } from "@/components/ui/toast/use-toast"
import type { MoonOnDay } from "@/stores/CalendarStore"

/**
 * One day cell of the month grid: day number, selection, click-to-create and drop target.
 * Events are drawn on top by the row's event layer (EventRow), not inside the cell.
 */
const props = defineProps<{
  date: RPGDate
  /** The season starting on this day, if one does */
  seasonStart?: Season
  /** The calendar's moons and their phase on this day, in the order they are shown */
  moons?: MoonOnDay[]
}>()

const emit = defineEmits<{
  "on-open-create-dialog": [date: RPGDate]
  "drag-enter": [date: RPGDate]
}>()

const { toast } = useToast()
const { t } = useI18n()
const { tellIfBanned } = useAccountBan()

const {
  selectDate,
  areDatesIdentical,
  isDateDuringEvent,
  updateEventFromSkeleton,
  resetSkeleton,
  getFormattedDateTitle
} = useCalendar()
const { selectedDate, isReadOnly, eventSkeleton, sortedMonths, defaultDate } =
  storeToRefs(useCalendar())

/** A day past the month's usual length: it only exists in the years a leap rule adds it */
const isLeapDay = computed(
  () => props.date.day > (sortedMonths.value[props.date.month]?.days ?? Infinity)
)

const moonLabel = useMoonLabel()

const moonsLabel = computed(() => (props.moons ?? []).map(moonLabel).join(", "))

const { isLg } = useScreen()

const isDefaultDate = computed(() => areDatesIdentical(props.date, defaultDate.value))
const isSelectedDate = computed(() => areDatesIdentical(props.date, selectedDate.value))

const dateName = computed(() => getFormattedDateTitle(props.date, true))

// Drop a dragged (single-day) event on this day
const isLoading = ref(false)

async function handleTileDrop() {
  if (isLoading.value) return
  // Dropped on the day it already is on
  if (isDateDuringEvent(eventSkeleton.value, props.date)) return

  isLoading.value = true

  eventSkeleton.value.startDate = props.date

  const { error } = await tryCatch(updateEventFromSkeleton())

  if (error) {
    if (tellIfBanned(error)) {
      isLoading.value = false
      return
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const apiError = (error as any).data as APIError

    apiError?.data?.errors?.forEach((error) => {
      toast({
        title: t("entity.calendar.event.editErrors.toastTitle"),
        variant: "destructive",
        description: t(`entity.calendar.event.editErrors.${error.path[1]}_${error.code}`),
        duration: ToastLifetime.MEDIUM
      })
    })

    isLoading.value = false
    return
  }

  isLoading.value = false
  resetSkeleton()
}
</script>

<template>
  <div
    class="tile relative border-grid-line bg-card p-1 text-muted-foreground transition-colors"
    @drop.prevent="handleTileDrop"
    @dragenter.prevent="emit('drag-enter', date)"
    @dragover.prevent
  >
    <button
      class="relative z-10 group block w-full text-xs text-left cursor-pointer"
      :aria-pressed="isSelectedDate"
      :aria-current="isDefaultDate ? 'date' : undefined"
      @click="selectDate(date)"
    >
      <span
        aria-hidden="true"
        class="inline-flex size-6 md:size-7 aspect-square items-center justify-center rounded-full border md:border-2 font-medium transition-colors group-hover:border-foreground"
        :class="{
          'bg-accent text-accent-foreground': isDefaultDate,
          'bg-foreground text-background': isSelectedDate && !isDefaultDate,
          'border-foreground': isSelectedDate,
          'border-transparent': !isLeapDay && !isSelectedDate,
          'leap-day border-dashed border-muted-foreground': isLeapDay && !isSelectedDate
        }"
        :title="isLeapDay ? $t('entity.calendar.months.leapDay') : undefined"
      >
        {{ date.day }}
      </span>

      <span class="sr-only">{{ dateName }}</span>

      <span v-if="isLeapDay" class="sr-only">({{ $t("entity.calendar.months.leapDay") }})</span>

      <!-- After the day number, which comes first -->
      <span
        v-if="seasonStart"
        class="absolute top-0 left-0 flex"
        :title="$t('entity.calendar.seasons.starts', { season: seasonStart.name })"
        data-testid="season-start"
      >
        <PhLeaf
          size="14"
          weight="fill"
          :class="
            seasonStart.color ? ['text-(--fg-color)', `element-${seasonStart.color}`] : 'opacity-60'
          "
          aria-hidden="true"
        />
        <span class="sr-only">
          ({{ $t("entity.calendar.seasons.starts", { season: seasonStart.name }) }})
        </span>
      </span>
    </button>

    <!-- Moons -->
    <div
      v-if="moons?.length"
      class="absolute top-8 inset-x-1 md:top-2 md:left-9 md:right-2 z-10 flex h-2 md:h-3.5 md:mt-0.5 items-center justify-center md:justify-end gap-px pointer-events-none"
      :class="{ 'md:gap-1': moons.length <= 6 }"
      data-testid="moons"
    >
      <UiTooltipProvider :delay-duration="0">
        <UiTooltip v-for="(item, index) in moons" :key="`moon-${index}`">
          <UiTooltipTrigger as-child>
            <span
              class="flex min-w-0 max-w-2 md:max-w-3.5 basis-2 md:basis-3.5 pointer-events-auto"
              :data-label="moonLabel(item)"
              data-testid="moon-phase"
            >
              <CalendarMoon
                class="w-full h-auto"
                :phase="item.phase.index"
                :color="item.moon.color"
                :shadow-color="item.moon.shadowColor"
                :hidden="item.moon.hidden"
              />
            </span>
          </UiTooltipTrigger>
          <UiTooltipContent>
            <p data-testid="moon-tooltip">{{ moonLabel(item) }}</p>
          </UiTooltipContent>
        </UiTooltip>
      </UiTooltipProvider>
      <span class="sr-only">{{ moonsLabel }}</span>
    </div>

    <!-- Client-only: which overlay to use depends on the viewport width. -->
    <ClientOnly>
      <LazyCalendarDialogCreateEvent
        v-if="!isReadOnly && isLg"
        :date
        btn-class="absolute inset-0 w-full h-full cursor-default z-0 transition-colors hover:bg-muted"
      />

      <button
        v-else-if="!isReadOnly && !isLg"
        type="button"
        tabindex="-1"
        aria-hidden="true"
        class="absolute inset-0 w-full h-full cursor-default z-0 transition-colors hover:bg-muted"
        data-testid="day-create-overlay"
        @click="emit('on-open-create-dialog', props.date)"
      />
    </ClientOnly>
  </div>
</template>

<style lang="scss" scoped>
.tile {
  border-right-width: 1px;
  border-bottom-width: 1px;
}
</style>
