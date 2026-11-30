<script lang="ts" setup>
import type { AcceptableValue } from "reka-ui"
import type { RPGDate } from "@@/models/Date"

import { PhXCircle } from "@phosphor-icons/vue"
import { isRegularMonth } from "@@/models/CalendarMonth"
import { fitDateToYear } from "#shared/utils/calendarDate"
import { cn } from "~/lib/utils"

const model = defineModel<RPGDate | null>()

const id = useId()

const props = defineProps<{
  initialDate?: RPGDate
  placeholder?: string
  required?: boolean
}>()

const { getFormattedDateTitle, getMonthName, defaultDate, getVisibleMonths, getMonthDays } =
  useCalendar()
const { sortedMonths, frame } = storeToRefs(useCalendar())

const popoverOpened = ref<boolean>(false)

const inputPlaceholder = computed<string>(() => {
  if (model.value) {
    return getFormattedDateTitle(model.value, true)
  } else if (props.placeholder) {
    return props.placeholder
  }

  return ""
})

const initialDateValue = props.initialDate ? { ...props.initialDate } : null

const monthTitle = computed<string>(() => {
  if (model.value) {
    return getMonthName(model.value.month)
  }

  return ""
})

const hasValue = computed<boolean>(() => !!model.value)

/** The months that have days in the date's year (blocks of leap-only extra days may not) */
const monthOptions = computed(() => (model.value ? getVisibleMonths(Number(model.value.year)) : []))

/** Days of the date's month in its year, leap days included */
const monthDays = computed(() =>
  model.value ? getMonthDays(Number(model.value.month), Number(model.value.year)) : 0
)

/** A day past the month's usual length: it only exists in the years a leap rule adds it */
const isLeapDay = (day: number) =>
  !!model.value && day > (sortedMonths.value[Number(model.value.month)]?.days ?? Infinity)

/**
 * Another year or month may not have the date's day (a leap day) or month (extra days only in
 * leap years): move to the nearest date that exists, as the day grid offers no other
 */
watch(
  () => model.value && [Number(model.value.year), Number(model.value.month)],
  (now, before) => {
    if (!model.value || !now || !before) return
    const fitted = fitDateToYear(model.value, frame.value)
    if (fitted.month !== Number(model.value.month)) model.value.month = fitted.month
    if (fitted.day !== Number(model.value.day)) model.value.day = fitted.day
  }
)

function setModelDay(day: number) {
  if (model.value) {
    model.value.day = day
  }
}

function handleMonthChange(e: AcceptableValue) {
  const monthId = Number(e)

  if (model.value) {
    model.value.month = monthId
  }
}

/**
 * Handle click if the date is null
 */
function handleNullClick() {
  // Early return
  if (model.value) return

  if (!model.value) {
    if (props.initialDate) {
      model.value = initialDateValue
    } else {
      model.value = { ...defaultDate }
    }
  }
}

function handleValueReset() {
  // Early return
  if (!model.value) return

  model.value = null
}
</script>

<template>
  <UiPopover v-model:open="popoverOpened">
    <UiPopoverTrigger>
      <div class="flex">
        <UiButton
          size="sm"
          variant="outline"
          :class="{
            'text-slate-500': !hasValue,
            'rounded-tr-none rounded-br-none': model
          }"
          @click.prevent="handleNullClick"
        >
          {{ inputPlaceholder }}
        </UiButton>
        <UiButton
          v-if="model && !required"
          size="sm"
          variant="outline"
          class="rounded-tl-none rounded-bl-none px-2"
          @click.prevent="handleValueReset"
        >
          <PhXCircle size="14" />
        </UiButton>
      </div>
    </UiPopoverTrigger>
    <UiPopoverContent v-if="model" align="start" side="bottom">
      <div class="grid grid-cols-2 items-center gap-x-2 gap-y-3">
        <UiSelect @update:model-value="handleMonthChange">
          <UiSelectTrigger>
            <UiSelectValue :placeholder="monthTitle" />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectGroup class="max-h-[50vh]">
              <UiSelectItem
                v-for="{ month, index } in monthOptions"
                :key="`popover-select-item-${id}-${index}`"
                :value="index.toString()"
              >
                {{ month.name }}
                <span v-if="!isRegularMonth(month)" class="text-muted-foreground">
                  · {{ $t("entity.calendar.months.extraDays") }}
                </span>
              </UiSelectItem>
            </UiSelectGroup>
          </UiSelectContent>
        </UiSelect>

        <UiInput v-model="model.year" type="number" />

        <hr class="col-span-2" />

        <div class="col-span-2">
          <div v-if="monthDays" class="grid grid-cols-7 gap-1">
            <button
              v-for="day in monthDays"
              :key="`popover-day-grid-${id}-${day}`"
              class="aspect-square rounded-full text-[.8em] transition-colors"
              :class="
                cn({
                  'hover:bg-accent hover:text-accent-foreground': day !== model.day,
                  'bg-primary text-primary-foreground hover:bg-accent hover:text-accent-foreground':
                    day === model.day,
                  'leap-day border border-dashed border-muted-foreground/60': isLeapDay(day)
                })
              "
              :title="isLeapDay(day) ? $t('entity.calendar.months.leapDay') : undefined"
              @click="setModelDay(day)"
            >
              {{ day }}
            </button>
          </div>
        </div>
      </div>
    </UiPopoverContent>
  </UiPopover>
</template>
