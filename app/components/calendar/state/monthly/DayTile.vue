<script lang="ts" setup>
import type { RPGDate } from "@@/models/Date"
import { breakpointsTailwind } from "@vueuse/core"
import { storeToRefs } from "pinia"
import { computed, ref } from "vue"

import { useToast } from "@/components/ui/toast"
import type { APIError } from "@@/models/Errors"
import { ToastLifetime } from "@/components/ui/toast/use-toast"

/**
 * One day cell of the month grid: day number, selection, click-to-create and drop target.
 * Events are drawn on top by the row's event layer (EventRow), not inside the cell.
 */
const props = defineProps<{
  date: RPGDate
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
const { selectedDate, isReadOnly, eventSkeleton } = storeToRefs(useCalendar())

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
        class="inline-flex size-7 md:size-8 aspect-square items-center justify-center rounded-full border md:border-2 border-transparent font-bold transition-colors group-hover:border-primary dark:group-hover:border-primary"
        :class="{
          'bg-secondary dark:bg-slate-700': isDefaultDate && !isSelectedDate,
          'bg-primary text-primary-foreground': isSelectedDate
        }"
      >
        {{ date.day }}
      </span>
    </button>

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
