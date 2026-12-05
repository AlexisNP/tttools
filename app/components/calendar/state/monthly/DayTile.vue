<script lang="ts" setup>
import type { RPGDate } from "@@/models/Date"
import type { Season } from "@@/models/Season"
import { PhFlag, PhFlagCheckered, PhLeaf } from "@phosphor-icons/vue"
import { breakpointsTailwind } from "@vueuse/core"
import { storeToRefs } from "pinia"
import { computed, ref } from "vue"

import { useToast } from "@/components/ui/toast"
import type { APIError } from "@@/models/Errors"
import { ToastLifetime } from "@/components/ui/toast/use-toast"
import type { EraMark, MoonOnDay } from "@/stores/CalendarStore"

/**
 * One day cell of the month grid: day number, selection, click-to-create and drop target.
 * Events are drawn on top by the row's event layer (EventRow), not inside the cell.
 */
const props = defineProps<{
  date: RPGDate
  /** The season starting on this day, if one does */
  seasonStart?: Season
  /** Eras starting or ending on this day (an era's end first) */
  eraMarks?: EraMark[]
  /** The calendar's moons and their phase on this day, in the order they are shown */
  moons?: MoonOnDay[]
}>()

const emit = defineEmits<{
  "on-open-create-dialog": [date: RPGDate]
  "drag-enter": [date: RPGDate]
}>()

const { toast } = useToast()
const { t } = useI18n()

const {
  defaultDate,
  selectDate,
  areDatesIdentical,
  isDateDuringEvent,
  updateEventFromSkeleton,
  resetSkeleton
} = useCalendar()
const { selectedDate, isReadOnly, eventSkeleton, sortedMonths } = storeToRefs(useCalendar())

/** A day past the month's usual length: it only exists in the years a leap rule adds it */
const isLeapDay = computed(
  () => props.date.day > (sortedMonths.value[props.date.month]?.days ?? Infinity)
)

/** "Âge des Lunes (AL) ends, and the year with it, Nouvel Âge (AN) starts" */
const eraLabel = computed(() =>
  (props.eraMarks ?? [])
    .map(({ span: { era }, kind }) => {
      const key = kind === "start" ? "starts" : era.endsYear ? "endsYear" : "ends"
      return t(`entity.calendar.eras.${key}`, { era: `${era.name} (${era.acronym})` })
    })
    .join(", ")
)

/** "Semetos: full moon", "Nox (private): new moon" */
function moonLabel({ moon, phase }: MoonOnDay): string {
  const key = moon.hidden ? "privatePhaseOf" : "phaseOf"
  return t(`entity.calendar.moons.${key}`, {
    moon: moon.name,
    phase: t(`entity.calendar.moons.phases.${phase.name}`)
  })
}

const moonsLabel = computed(() => (props.moons ?? []).map(moonLabel).join(", "))

const breakpoints = useBreakpoints(breakpointsTailwind)

const isDefaultDate = computed(() => areDatesIdentical(props.date, defaultDate))
const isSelectedDate = computed(() => areDatesIdentical(props.date, selectedDate.value))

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
    class="tile relative p-1 md:p-2 md:pt-1 text-slate-500 dark:text-slate-300 transition-all"
    @drop.prevent="handleTileDrop"
    @dragenter.prevent="emit('drag-enter', date)"
    @dragover.prevent
  >
    <button
      class="relative z-10 group block w-full text-2xs md:text-xs text-center cursor-pointer"
      @click="selectDate(date)"
    >
      <span
        class="inline-flex size-7 md:size-8 aspect-square items-center justify-center rounded-full border md:border-2 font-bold transition-colors group-hover:border-primary dark:group-hover:border-primary"
        :class="{
          'bg-secondary dark:bg-slate-700': isDefaultDate && !isSelectedDate,
          'bg-primary text-primary-foreground': isSelectedDate,
          'border-transparent': !isLeapDay,
          'leap-day border-dashed border-slate-400 dark:border-slate-500': isLeapDay
        }"
        :title="isLeapDay ? $t('entity.calendar.months.leapDay') : undefined"
      >
        {{ date.day }}
      </span>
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
            seasonStart.color ? ['text-(--bg-color)', `element-${seasonStart.color}`] : 'opacity-60'
          "
          aria-hidden="true"
        />
        <span class="sr-only">
          ({{ $t("entity.calendar.seasons.starts", { season: seasonStart.name }) }})
        </span>
      </span>
      <!-- Eras in the other corner: a flag where one starts, a checkered flag where one ends -->
      <span
        v-if="eraMarks?.length"
        class="absolute top-0 right-0 flex text-accent-strong"
        :title="eraLabel"
        data-testid="era-mark"
      >
        <template v-for="mark in eraMarks" :key="`${mark.kind}-${mark.span.index}`">
          <PhFlag
            v-if="mark.kind === 'start'"
            size="14"
            weight="fill"
            aria-hidden="true"
            data-testid="era-start"
          />
          <PhFlagCheckered
            v-else
            size="14"
            weight="fill"
            aria-hidden="true"
            data-testid="era-end"
          />
        </template>
        <span class="sr-only">({{ eraLabel }})</span>
      </span>
    </button>

    <!-- Moons under the day number, in one line: on narrow days they shrink to fit -->
    <div
      v-if="moons?.length"
      class="relative z-10 flex h-2 md:h-3.5 mt-px md:mt-0.5 items-center justify-center gap-px md:gap-1"
      data-testid="moons"
    >
      <span
        v-for="(item, index) in moons"
        :key="`moon-${index}`"
        class="flex min-w-0 max-w-2 md:max-w-3.5 basis-2 md:basis-3.5"
        :title="moonLabel(item)"
      >
        <CalendarMoon
          class="w-full h-auto"
          :phase="item.phase.index"
          :color="item.moon.color"
          :shadow-color="item.moon.shadowColor"
          :hidden="item.moon.hidden"
        />
      </span>
      <span class="sr-only">{{ moonsLabel }}</span>
    </div>

    <!-- Client-only: which overlay to use depends on the viewport width. They're invisible
         click targets, so nothing visible is missing from the server render -->
    <ClientOnly>
      <LazyCalendarDialogCreateEvent
        v-if="!isReadOnly && breakpoints.lg.value"
        :date
        btn-class="absolute inset-0 w-full h-full cursor-default z-0"
      />

      <button
        v-else-if="!isReadOnly && !breakpoints.lg.value"
        class="absolute inset-0 w-full h-full cursor-default z-0"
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
