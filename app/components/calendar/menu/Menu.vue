<script lang="ts" setup>
import { PhCalendarDots, PhEye } from "@phosphor-icons/vue"
import { useCalendar } from "@/stores/CalendarStore"

const { setGuestPreview } = useCalendar()
const { openSidebar } = useUiStore()
const { isReadOnly, defaultDate, isGuestPreview } = storeToRefs(useCalendar())
</script>

<template>
  <header class="md:mt-2 grid gap-1 md:gap-4 border-border border-b transition-colors">
    <div class="px-5 md:px-8 flex items-center justify-between gap-2">
      <menu class="flex items-center gap-1 md:gap-2">
        <!-- Phones have the sidebar in a sheet: its date tools open from here -->
        <li class="md:hidden">
          <UiButton
            variant="outline"
            size="icon"
            :aria-label="$t('entity.calendar.sidebar.open')"
            data-testid="calendar-sidebar-open"
            @click="openSidebar"
          >
            <PhCalendarDots size="20" />
          </UiButton>
        </li>
        <li>
          <LazyCalendarDialogQuickCreateEvent v-if="!isReadOnly" />
        </li>
        <li class="max-md:hidden">
          <LazyCalendarMenuToday v-if="defaultDate" />
        </li>
        <li class="md:ml-4">
          <CalendarCurrentDate />
        </li>
      </menu>

      <menu class="flex items-center gap-2">
        <li>
          <CalendarSearchCTA />
        </li>
        <!-- Below md, the calendar is edited from the options menu -->
        <li v-if="!isReadOnly" class="max-md:hidden">
          <CalendarEditCTA />
        </li>
        <li>
          <CalendarOptionsCTA />
        </li>
      </menu>
    </div>

    <!-- The GM sees the calendar as visitors do: said here, with the way back -->
    <div
      v-if="isGuestPreview && !isReadOnly"
      class="mx-5 md:mx-8 flex items-center gap-2 rounded-md border border-dashed px-3 py-1.5"
      data-testid="guest-preview"
    >
      <PhEye size="18" weight="fill" class="shrink-0" aria-hidden="true" />
      <p class="grow text-sm">{{ $t("entity.calendar.guestPreview.notice") }}</p>
      <UiButton
        size="sm"
        variant="secondary"
        class="shrink-0"
        data-testid="guest-preview-stop"
        @click="setGuestPreview(false)"
      >
        {{ $t("entity.calendar.guestPreview.stop") }}
      </UiButton>
    </div>

    <div class="mx-5 md:mx-8">
      <CalendarMenuSubnav />
    </div>
  </header>
</template>
