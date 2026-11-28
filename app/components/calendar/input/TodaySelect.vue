<script lang="ts" setup>
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"

import { PhCalendarBlank } from "@phosphor-icons/vue"

const model = defineModel<RPGDate>({ required: true })

const props = defineProps<{
  availableMonths: CalendarMonth[]
}>()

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
  <div class="flex gap-2 items-stretch">
    <UiInput
      id="new-month-current-day"
      v-model="model.day"
      type="number"
      name="newMonthCurrentDay"
      :placeholder="$t('entity.calendar.months.daysNameSingular')"
      min="1"
      step="1"
      class="invalid:border-red-600"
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
          v-for="(m, index) in props.availableMonths"
          :key="m.name"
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
      step="1"
      class="invalid:border-red-600"
    />
  </div>
</template>
