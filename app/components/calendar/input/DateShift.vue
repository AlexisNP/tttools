<script lang="ts" setup>
import type { AcceptableValue } from "reka-ui"
import { DATE_SHIFT_MAX, dateShiftUnits, type DateShiftUnit } from "@@/models/Date"

const {
  testId,
  min = 0,
  error
} = defineProps<{
  testId: string
  min?: number
  error?: string | null
}>()

const amount = defineModel<string>("amount", { required: true })
const unit = defineModel<DateShiftUnit>("unit", { required: true })

const { t } = useI18n()
const { hasWeeks } = storeToRefs(useCalendar())

const units = computed(() =>
  dateShiftUnits.filter((option) => option !== "weeks" || hasWeeks.value)
)
const amountCount = computed(() => Math.abs(Number(amount.value)) || 0)
const errorId = useId()

function setAmount(value: string | number) {
  amount.value = String(value)
}

function setUnit(value: AcceptableValue) {
  unit.value = value as DateShiftUnit
}
</script>

<template>
  <div class="grid gap-2">
    <div class="grid grid-cols-2 gap-2">
      <UiInput
        :model-value="amount"
        type="number"
        :min
        :max="DATE_SHIFT_MAX"
        step="1"
        :aria-label="t('entity.calendar.sidebar.amount')"
        :aria-invalid="!!error || undefined"
        :aria-describedby="error ? errorId : undefined"
        :data-testid="`${testId}-amount`"
        @update:model-value="setAmount"
      />
      <UiSelect :model-value="unit" @update:model-value="setUnit">
        <UiSelectTrigger
          :aria-label="t('entity.calendar.sidebar.unit')"
          :data-testid="`${testId}-unit`"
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

    <FieldError v-if="error" :id="errorId" :data-testid="`${testId}-error`">{{ error }}</FieldError>
  </div>
</template>
