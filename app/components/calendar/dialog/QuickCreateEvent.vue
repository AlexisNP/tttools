<script setup lang="ts">
import { PhPlus } from "@phosphor-icons/vue"
import { VisuallyHidden } from "reka-ui"

const isDialogOpen = ref<boolean>(false)
const { resetSkeleton } = useCalendar()

// Watch the popover state
watch(isDialogOpen, (hasOpened, _o) => {
  if (hasOpened) {
    resetSkeleton()
  }
})

// Toggles the dialog
function toggleDialog() {
  isDialogOpen.value = !isDialogOpen.value
}

/**
 * Prevents the modal from closing if's still loading
 */
function handleClosing() {
  setTimeout(() => resetSkeleton(), 100)
}
</script>

<template>
  <!-- Sized with responsive classes rather than JS breakpoints, so the server render matches
       every width: a floating icon button below md, a labelled button from md up -->
  <UiButton
    class="max-md:fixed max-md:bottom-8 max-md:right-8 max-md:z-50 max-md:size-14 max-md:p-0 max-md:rounded-xl"
    :aria-label="$t('entity.calendar.event.newEvent')"
    @click="toggleDialog"
  >
    <PhPlus class="size-6 md:size-[18px]" weight="bold" />

    <strong class="max-md:hidden font-semibold">
      {{ $t("entity.calendar.event.newEvent") }}
    </strong>
  </UiButton>

  <UiDialog v-model:open="isDialogOpen">
    <UiDialogContent
      class="max-md:translate-0 max-md:inset-0 max-md:w-full max-md:block"
      :trap-focus="true"
      @escape-key-down="handleClosing"
      @pointer-down-outside="handleClosing"
    >
      <UiDialogTitle class="max-md:mb-8">
        {{ $t("entity.calendar.event.addSingle") }}
      </UiDialogTitle>

      <VisuallyHidden>
        <UiDialogDescription>
          {{ $t("entity.calendar.event.addSingleDescription") }}
        </UiDialogDescription>
      </VisuallyHidden>

      <CalendarFormCreateEvent @event-created="toggleDialog" />
    </UiDialogContent>
  </UiDialog>
</template>
