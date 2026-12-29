<script lang="ts" setup>
import { PhXCircle } from "@phosphor-icons/vue"
import { YEAR_MAX, isYearInRange } from "@@/models/Date"
import { NO_MONTH } from "@@/models/Characters"
import { keepYears, type FormCharacterDate } from "~/utils/character/characterForm"

defineProps<{
  label: string
  hasCalendar: boolean
}>()

const value = defineModel<FormCharacterDate>({ required: true })

const id = useId()
const { hasEras } = storeToRefs(useCalendar())
const { formatYear } = useCalendar()

const eraYear = computed(() => {
  if (!hasEras.value || !value.value.date) return null
  const { year } = value.value.date
  const shown = formatYear({ day: 1, month: 0, year })
  return shown === String(year) ? null : shown
})

function setYearOnly(yearOnly: boolean | "indeterminate") {
  const { date } = value.value
  value.value.yearOnly = yearOnly === true
  if (date) value.value.date = yearOnly ? keepYears(date) : { day: 1, month: 0, year: date.year }
}

function setYear(text: string | number) {
  const year = Number(text)
  if (String(text).trim() === "") value.value.date = null
  else if (Number.isInteger(year) && isYearInRange(year)) {
    value.value.date = { day: 1, month: NO_MONTH, year }
  }
}
</script>

<template>
  <div role="group" class="grid content-start gap-3" :aria-labelledby="`${id}-label`">
    <span :id="`${id}-label`" class="text-sm leading-none font-medium">{{ label }}</span>

    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div v-if="value.yearOnly" class="flex">
        <UiInput
          :model-value="value.date?.year"
          type="number"
          step="1"
          :min="-YEAR_MAX"
          :max="YEAR_MAX"
          class="h-9 w-28"
          :class="{ 'rounded-r-none border-r-0': value.date }"
          :aria-label="$t('entity.character.dates.year')"
          :placeholder="$t('entity.character.dates.year')"
          data-testid="character-date-year"
          @update:model-value="setYear"
        />
        <UiButton
          v-if="value.date"
          type="button"
          size="sm"
          variant="outline"
          class="rounded-l-none px-2"
          :aria-label="$t('ui.action.clearDate')"
          @click="value.date = null"
        >
          <PhXCircle size="14" />
        </UiButton>
      </div>
      <CalendarInputRPGDate
        v-else
        v-model="value.date"
        :placeholder="$t('entity.character.dates.choose')"
      />

      <div v-if="hasCalendar && (value.date || value.yearOnly)" class="flex items-center gap-2">
        <UiCheckbox
          :id="`${id}-year`"
          :model-value="value.yearOnly"
          data-testid="character-date-year-only"
          @update:model-value="setYearOnly"
        />
        <UiLabel :for="`${id}-year`" class="font-normal">
          {{ $t("entity.character.dates.yearOnly") }}
        </UiLabel>
      </div>
    </div>

    <p v-if="value.yearOnly && hasCalendar && eraYear" class="text-caption text-muted-foreground">
      {{ $t("entity.calendar.eras.yearIs", { year: eraYear }) }}
    </p>

    <div v-if="value.date" class="flex items-center gap-2.5">
      <UiSwitch :id="`${id}-hidden`" v-model="value.hidden" data-testid="character-date-hide" />
      <UiLabel :for="`${id}-hidden`" class="font-normal">
        {{ $t("entity.character.dates.hide") }}
      </UiLabel>
    </div>
  </div>
</template>
