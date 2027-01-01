<script lang="ts" setup>
const { isDeleteEventModalOpen, eventSkeleton, lastActiveEvent } = storeToRefs(useCalendar())

const isLoading = ref<boolean>(false)

// Watch the popover state
watch(
  isDeleteEventModalOpen,
  (hasOpened, _o) => {
    if (hasOpened && lastActiveEvent.value) {
      eventSkeleton.value = structuredClone(toRaw(lastActiveEvent.value))
    }
  },
  { immediate: true }
)

/**
 * Prevents the modal from closing if's still loading
 *
 * @param e The closing event (can be keydown or click)
 */
function handleClosing(e: Event): void {
  if (isLoading.value) {
    e.preventDefault()
  }
}
</script>

<template>
  <UiAlertDialog v-model:open="isDeleteEventModalOpen">
    <UiAlertDialogContent
      :disable-outside-pointer-events="true"
      :trap-focus="true"
      @escape-key-down="handleClosing"
      @focus-outside="handleClosing"
      @interact-outside="handleClosing"
      @pointer-down-outside="handleClosing"
    >
      <UiAlertDialogTitle>{{ $t("entity.calendar.event.deleteDialog.title") }}</UiAlertDialogTitle>

      <UiAlertDialogDescription>
        {{ $t("entity.calendar.event.deleteDialog.subtitle") }}
        {{ $t("entity.calendar.event.deleteDialog.relationships", 1) }}
        <template v-if="lastActiveEvent?.repeat">
          <br />
          {{ $t("entity.calendar.event.deleteDialog.seriesNote") }}
        </template>
      </UiAlertDialogDescription>

      <CalendarFormDeleteEvent />
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
