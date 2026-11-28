<script lang="ts" setup>
import { storeToRefs } from "pinia"
import { computed } from "vue"

import { PhMapPin } from "@phosphor-icons/vue"

const { defaultDate, getFormattedDateTitle, getRelativeString, getDifferenceInDays } = useCalendar()
const { selectedDate } = storeToRefs(useCalendar())

const mainDateTitle = computed(() => getFormattedDateTitle(selectedDate.value, true))
// const mainDateTitle = computed(() => convertDateToDays(selectedDate.value))

const dateDifference = computed(() => getRelativeString(defaultDate, selectedDate.value))
const isToday = computed(() => getDifferenceInDays(defaultDate, selectedDate.value) === 0)
</script>

<template>
  <div class="grid md:flex md:gap-2 items-center">
    <h1 class="text-lg md:text-2xl max-md:leading-tight font-bold flex items-center gap-1">
      <!-- Only shown from md up, so the md size is the only one that matters -->
      <PhMapPin :size="26" class="max-md:hidden" weight="light" />
      {{ mainDateTitle }}
    </h1>
    <h2 v-if="!isToday" class="text-sm max-md:leading-tight md:text-xl italic opacity-75">
      <span class="max-md:hidden">–</span> {{ dateDifference }}
    </h2>
  </div>
</template>
