<script lang="ts" setup>
import type { AcceptableValue } from "reka-ui"
import {
  DATE_SHIFT_MAX,
  dateShiftSchema,
  dateShiftUnits,
  type DateShift,
  type DateShiftUnit
} from "@@/models/Date"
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
const units = computed(() => dateShiftUnits.filter((unit) => unit !== "weeks" || hasWeeks.value))
const unit = computed<DateShiftUnit>(() =>
  units.value.includes(operation.value.unit) ? operation.value.unit : "days"
)

/** A toggle group lets its item be turned off: one direction is always on */
function setDirection(value: AcceptableValue) {
  if (value === "add" || value === "subtract") operation.value.direction = value
}

function setAmount(value: string | number) {
  operation.value.amount = String(value)
}

function setUnit(value: AcceptableValue) {
  operation.value.unit = value as DateShiftUnit
}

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
const amountErrorId = useId()

/** For the units' plural: "1 day", "3 days" */
const amountCount = computed(() => Math.abs(Number(operation.value.amount)) || 0)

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
      <UiToggleGroup
        :model-value="operation.direction"
        type="single"
        variant="outline"
        class="grid grid-cols-2"
        :aria-label="t('entity.calendar.sidebar.operation')"
        @update:model-value="setDirection"
      >
        <UiToggleGroupItem
          v-for="direction in ['add', 'subtract'] as const"
          :key="direction"
          :value="direction"
          :data-testid="`sidebar-math-${direction}`"
        >
          {{ t(`entity.calendar.sidebar.${direction}`) }}
        </UiToggleGroupItem>
      </UiToggleGroup>

      <div class="grid grid-cols-2 gap-2">
        <UiInput
          :model-value="operation.amount"
          type="number"
          min="0"
          :max="DATE_SHIFT_MAX"
          step="1"
          :aria-label="t('entity.calendar.sidebar.amount')"
          :aria-invalid="hasAmountError || undefined"
          :aria-describedby="hasAmountError ? amountErrorId : undefined"
          data-testid="sidebar-math-amount"
          @update:model-value="setAmount"
        />
        <UiSelect :model-value="unit" @update:model-value="setUnit">
          <UiSelectTrigger
            :aria-label="t('entity.calendar.sidebar.unit')"
            data-testid="sidebar-math-unit"
          >
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem v-for="option in units" :key="option" :value="option">
              {{ t(`entity.calendar.sidebar.units.${option}`, amountCount) }}
            </UiSelectItem>
          </UiSelectContent>
        </UiSelect>
      </div>

      <FieldError v-if="hasAmountError" :id="amountErrorId" data-testid="sidebar-math-error">
        {{ t("entity.calendar.sidebar.amountError", { max }) }}
      </FieldError>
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
