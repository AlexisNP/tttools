<script lang="ts" setup>
import { useCalendar } from "@/stores/CalendarStore"
import { computed, type Component, type ComputedRef } from "vue"

// import { PhMagnifyingGlass } from '@phosphor-icons/vue'
import MonthlyLayout from "./state/monthly/Layout.vue"
import YearLayout from "./state/yearly/Layout.vue"

const { revealAdvancedSearch } = useCalendar()
const {
  currentConfig,
  activeCalendar,
  isReadOnly,
  isAdvancedSearchOpen,
  isEditCalendarOpen,
  isEditEventModalOpen,
  isDeleteEventModalOpen
} = storeToRefs(useCalendar())
const { reportItem } = useModeration()

const hasOpenedSearch = useOpenedOnce(isAdvancedSearchOpen)
const hasOpenedEdit = useOpenedOnce(isEditCalendarOpen)
const hasOpenedEventEdit = useOpenedOnce(isEditEventModalOpen)
const hasOpenedEventDelete = useOpenedOnce(isDeleteEventModalOpen)

const { control_period: searchShortcut } = useMagicKeys()
whenever(() => searchShortcut?.value, revealAdvancedSearch)

onNuxtReady(async () => {
  await import("./search/CalendarSearch.vue")
  if (isReadOnly.value) return
  await import("./form/CreateEvent.vue")
  await import("./dialog/CreateEvent.vue")
  await import("./dialog/UpdateEvent.vue")
  await import("./dialog/DeleteEvent.vue")
  if (activeCalendar.value?.hasCharacters) await import("./input/MentionEditor.vue")
  await import("./dialog/EditActiveCalendar.vue")
})

const currentViewComponent: ComputedRef<Component> = computed<Component>(() => {
  switch (currentConfig.value.viewType) {
    case "month":
      return MonthlyLayout

    case "year":
    default:
      return YearLayout
  }
})
</script>

<template>
  <div class="h-full w-full relative">
    <div class="h-full grid grid-rows-[auto_1fr]">
      <CalendarMenu />

      <component :is="currentViewComponent" />

      <LazyCalendarSearch v-if="hasOpenedSearch" />
      <CalendarEventDetailsPopover />
      <LazyCalendarDialogEditActiveCalendar v-if="!isReadOnly && hasOpenedEdit" />
      <LazyCalendarDialogUpdateEvent v-if="!isReadOnly && hasOpenedEventEdit" />
      <LazyCalendarDialogDeleteEvent v-if="!isReadOnly && hasOpenedEventDelete" />
      <LazyModerationReportDialog v-if="isReadOnly && reportItem" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.screen-move, /* apply transition to moving elements */
.screen-enter-active,
.screen-leave-active {
  transition: all 0.4s ease-out;
}

.screen-enter-from,
.screen-leave-to {
  opacity: 0;
}

/* ensure leaving items are taken out of layout flow so that moving
   animations can be calculated correctly. */
.screen-leave-active {
  position: absolute;
}
</style>
