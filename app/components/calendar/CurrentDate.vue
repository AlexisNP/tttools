<script lang="ts" setup>
import { storeToRefs } from "pinia"
import { computed } from "vue"

const { getFormattedDateTitle, getEraYear } = useCalendar()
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
</script>

<template>
  <div class="grid md:flex md:gap-2 items-center">
    <h1 class="font-display text-xl max-md:leading-tight lg:text-section" :title="eraTitle">
      {{ mainDateTitle }}
    </h1>
  </div>
</template>
