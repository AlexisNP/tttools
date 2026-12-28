<script setup lang="ts">
import { PhDotsThreeVertical, PhGear } from "@phosphor-icons/vue"

/** The gear of the calendar page: opens the calendar's options */
const isOpen = ref(false)
</script>

<template>
  <UiButton
    variant="secondary"
    size="icon"
    class="max-md:size-7"
    :aria-label="$t('entity.calendar.seeOptions')"
    data-testid="calendar-options"
    @click="isOpen = true"
  >
    <PhGear class="max-md:hidden" size="20" weight="fill" />
    <PhDotsThreeVertical class="md:hidden" size="20" weight="bold" />
  </UiButton>

  <LazyCalendarDialogOptions :modal-state="isOpen" @on-close="isOpen = false" />
</template>
