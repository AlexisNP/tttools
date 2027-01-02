<script lang="ts" setup>
import { DATE_SHIFT_MAX, dateShiftSchema, type DateShift, type DateShiftUnit } from "@@/models/Date"
import { PhArrowRight, PhCalendarPlus } from "@phosphor-icons/vue"

/**
 * The sidebar's relative math: the sidebar's date plus or minus an amount of days, weeks, months
 * or years (see `shiftDate` for how each counts). The result can be jumped to, which leaves the
 * sidebar's date as it is, or become the sidebar's date, to work on from there.
 */
const { t, locale } = useI18n()
const { shiftDate, jumpToDate, setSidebarDate, getFormattedDateTitle, areDatesIdentical } =
  useCalendar()
const { sidebarDate, hasWeeks, selectedDate, currentRPGDate } = storeToRefs(useCalendar())
const { closeSidebar } = useUiStore()

type Direction = "add" | "subtract"

/**
 * The operation, as typed: kept when another tab opens (only the open tab is drawn), and between
 * the sheet and the sidebar
 */
const operation = useState("calendar-sidebar-math", () => ({
  direction: "add" as Direction,
  amount: "1",
  unit: "days" as DateShiftUnit
}))

/** Weeks only for calendars that have them */
const unit = computed<DateShiftUnit>(() =>
  operation.value.unit === "weeks" && !hasWeeks.value ? "days" : operation.value.unit
)

const directions = computed(() => [
  { value: "add" as const, label: t("entity.calendar.sidebar.add") },
  { value: "subtract" as const, label: t("entity.calendar.sidebar.subtract") }
])

/** The move, once the amount reads as a whole number within the limit */
const shift = computed<DateShift | null>(() => {
  const text = operation.value.amount.trim()
  const sign = operation.value.direction === "add" ? 1 : -1
  const parsed = dateShiftSchema.safeParse({
    amount: text === "" ? Number.NaN : Number(text) * sign,
    unit: unit.value
  })
  return parsed.success ? parsed.data : null
})

/** Only once something is typed: an emptied field is being typed in */
const hasAmountError = computed(() => !shift.value && operation.value.amount.trim() !== "")

const result = computed(() => (shift.value ? shiftDate(sidebarDate.value, shift.value) : null))

/** Nothing to do when the result's month is viewed and the result selected already */
const isAtResult = computed(
  () =>
    !result.value ||
    (currentRPGDate.value.month === result.value.month &&
      currentRPGDate.value.year === result.value.year &&
      areDatesIdentical(selectedDate.value, result.value))
)

/** In the sheet, the jump closes it: the calendar is what to see next */
function jumpToResult() {
  if (!result.value) return
  jumpToDate(result.value, { keepSidebarDate: true })
  closeSidebar()
}

function useAsDate() {
  if (result.value) setSidebarDate(result.value)
}

const max = computed(() => new Intl.NumberFormat(locale.value).format(DATE_SHIFT_MAX))
</script>

<template>
  <div class="grid gap-4">
    <dl class="grid gap-0.5 text-sm">
      <dt class="text-muted-foreground">{{ t("entity.calendar.sidebar.start") }}</dt>
      <dd class="font-bold" data-testid="sidebar-math-start">
        {{ getFormattedDateTitle(sidebarDate, true) }}
      </dd>
    </dl>

    <div class="grid gap-2">
      <ChoiceToggle
        v-model="operation.direction"
        :options="directions"
        item-test-id="sidebar-math"
        class="grid grid-cols-2"
        :aria-label="t('entity.calendar.sidebar.operation')"
      />

      <CalendarInputDateShift
        v-model:amount="operation.amount"
        :unit
        test-id="sidebar-math"
        :error="hasAmountError ? t('entity.calendar.sidebar.amountError', { max }) : null"
        @update:unit="operation.unit = $event"
      />
    </div>

    <template v-if="result">
      <hr class="border-border" />

      <dl class="grid gap-0.5 text-sm">
        <dt class="text-muted-foreground">{{ t("entity.calendar.sidebar.result") }}</dt>
        <dd class="text-lg font-bold leading-tight" data-testid="sidebar-math-result">
          {{ getFormattedDateTitle(result, true) }}
        </dd>
      </dl>

      <div class="grid gap-2">
        <UiButton
          class="w-full gap-1.5"
          :disabled="isAtResult"
          data-testid="sidebar-math-jump"
          @click="jumpToResult"
        >
          <PhArrowRight size="18" aria-hidden="true" />
          {{ t("entity.calendar.sidebar.jumpToResult") }}
        </UiButton>
        <UiButton
          variant="secondary"
          class="w-full gap-1.5"
          :disabled="areDatesIdentical(result, sidebarDate)"
          data-testid="sidebar-math-use"
          @click="useAsDate"
        >
          <PhCalendarPlus size="18" aria-hidden="true" />
          {{ t("entity.calendar.sidebar.useAsDate") }}
        </UiButton>
      </div>
    </template>
  </div>
</template>
