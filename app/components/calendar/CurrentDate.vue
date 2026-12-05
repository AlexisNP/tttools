<script lang="ts" setup>
import { storeToRefs } from "pinia"
import { computed } from "vue"

const { defaultDate, getFormattedDateTitle, getRelativeString, getDifferenceInDays, getEraYear } =
  useCalendar()
const { selectedDate } = storeToRefs(useCalendar())
const { t } = useI18n()

const mainDateTitle = computed(() => getFormattedDateTitle(selectedDate.value, true))

/** The selected date's era in full, for the acronym after its year */
const eraTitle = computed(() => {
  const era = getEraYear(selectedDate.value).span?.era
  return era
    ? t("entity.calendar.eras.current", { eras: `${era.name} (${era.acronym})` })
    : undefined
})
// const mainDateTitle = computed(() => convertDateToDays(selectedDate.value))

const dateDifference = computed(() => getRelativeString(defaultDate, selectedDate.value))
const isToday = computed(() => getDifferenceInDays(defaultDate, selectedDate.value) === 0)
</script>

<template>
  <div class="grid md:flex md:gap-2 items-center">
    <h1
      class="md:text-lg lg:text-2xl max-md:leading-tight font-bold"
      :title="eraTitle"
    >
      {{ mainDateTitle }}
    </h1>
    <!-- Date difference is turned off so it doesn't cause overflow and layout shifts -->
    <!-- <h2 v-if="!isToday" class="text-sm max-md:leading-tight md:text-xl italic opacity-75">
      <span class="max-md:hidden">–</span> {{ dateDifference }}
    </h2> -->
  </div>
</template>
