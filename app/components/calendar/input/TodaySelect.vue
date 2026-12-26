<script lang="ts" setup>
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { YEAR_MAX, isYearInRange, type RPGDate } from "@@/models/Date"
import type { LeapRule } from "@@/models/LeapRule"
import { eraSpans, eraYear, isRemovedDay, type Era } from "@@/models/Era"
import { calendarFrame, fitDateToYear, frameEraCalendar, monthDays } from "#shared/utils/calendar"

import { PhCalendarBlank } from "@phosphor-icons/vue"

const model = defineModel<RPGDate>({ required: true })

const props = defineProps<{
  availableMonths: CalendarMonth[]
  leapRules?: LeapRule[]
  /** The form's eras, months by index: today's year is also shown in its era's count */
  eras?: Era[]
}>()

const { t } = useI18n()

/**
 * The months in their list order, which is their final order, the leap rules and the eras
 * (the days they remove are not offered)
 */
const frame = computed(() =>
  calendarFrame(
    props.availableMonths.map((month, position) => ({ ...month, position })),
    props.leapRules,
    props.eras
  )
)

/** Today's year in its era's count ("210 AL"), when it falls in an era */
const todayEraYear = computed(() => {
  if (!props.eras?.length) return null
  const { year, span } = eraYear(model.value, eraSpans(props.eras, frameEraCalendar(frame.value)))
  return span ? `${year} ${span.era.acronym}` : null
})

/** Today on a day an era removes, ending its year early: it cannot be saved */
const isRemoved = computed(() => isRemovedDay(model.value, props.eras ?? []))

/** The months that have days in today's year (blocks of leap-only extra days may not) */
const monthOptions = computed(() =>
  props.availableMonths.flatMap((month, index) =>
    monthDays(index, Number(model.value.year), frame.value) > 0 ? [{ month, index }] : []
  )
)

/** Days in today's month, in today's year: the day input's maximum */
const todayMonthDays = computed(() =>
  monthDays(Number(model.value.month), Number(model.value.year), frame.value)
)

// Another year or month may not have today's day (a leap day) or month (extra days only in
// leap years): move to the nearest date that exists. The day typed in is left to the input's
// own check
watch(
  () => [Number(model.value.year), Number(model.value.month)],
  () => {
    if (!monthOptions.value.length) return
    const fitted = fitDateToYear(model.value, frame.value)
    if (fitted.month !== Number(model.value.month)) model.value.month = fitted.month
    if (fitted.day < Number(model.value.day)) model.value.day = fitted.day
  }
)

/**
 * Months are listed in their final order, so a month's index here is the index dates use
 * (0 = first month of the year)
 */
function setTodayMonth(index: number) {
  model.value.month = index
}

const todayMonthName = computed(() => props.availableMonths[model.value.month]?.name)
</script>

<template>
  <div class="grid gap-2">
    <div class="flex gap-2 items-stretch">
      <UiInput
        id="new-month-current-day"
        v-model="model.day"
        type="number"
        name="newMonthCurrentDay"
        :placeholder="$t('entity.calendar.months.daysNameSingular')"
        min="1"
        :max="todayMonthDays || undefined"
        step="1"
      />

      <UiDropdownMenu>
        <UiDropdownMenuTrigger as-child :disabled="props.availableMonths.length < 1">
          <UiButton size="sm" variant="secondary">
            <PhCalendarBlank size="18" weight="fill" />

            <template v-if="props.availableMonths.length < 1">
              {{ $t("entity.calendar.months.noneAvailable") }}
            </template>
            <template v-else-if="todayMonthName">
              {{ todayMonthName }}
            </template>
            <template v-else>
              {{ $t("entity.calendar.months.chooseOne") }}
            </template>
          </UiButton>
        </UiDropdownMenuTrigger>
        <UiDropdownMenuContent :side="'bottom'" :collision-padding="30">
          <UiDropdownMenuLabel>
            {{ $t("entity.calendar.months.available") }}
          </UiDropdownMenuLabel>
          <UiDropdownMenuSeparator />
          <UiDropdownMenuItem
            v-for="{ month: m, index } in monthOptions"
            :key="`${index}-${m.name}`"
            @click="setTodayMonth(index)"
          >
            {{ m.name }}
          </UiDropdownMenuItem>
        </UiDropdownMenuContent>
      </UiDropdownMenu>

      <UiInput
        id="new-month-current-day"
        v-model="model.year"
        type="number"
        name="newMonthCurrentYear"
        :placeholder="$t('entity.calendar.years.nameSingular')"
        :min="-YEAR_MAX"
        :max="YEAR_MAX"
        step="1"
        :aria-invalid="!isYearInRange(model.year) || undefined"
      />
    </div>

    <p v-if="todayEraYear" class="text-sm text-muted-foreground" data-testid="today-era-year">
      {{ t("entity.calendar.eras.yearIs", { year: todayEraYear }) }}
    </p>
    <FieldError v-if="isRemoved" data-testid="today-removed">
      {{ t("entity.calendar.eras.todayRemoved") }}
    </FieldError>
  </div>
</template>
