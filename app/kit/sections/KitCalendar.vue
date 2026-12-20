<script setup lang="ts">
import {
  Calendar,
  CalendarCurrentDate,
  CalendarSidebarDateTab,
  CalendarSidebarMathTab
} from "#components"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"
</script>

<template>
  <KitSection
    id="calendar"
    title="Calendar"
    description="The calendar as its page shows it, with its own menu (month and year views, search). It opens overlays, so it is shown once, in the page's mode."
  >
    <!-- Full width on phones, as on its page: the month grid needs the whole screen -->
    <div
      class="-mx-4 h-[720px] overflow-hidden border-y sm:mx-0 sm:rounded-lg sm:border"
      data-testid="kit-calendar"
    >
      <Calendar />
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Sidebar tools (the date and math tabs)</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        Not in the kit: the panel around them (the calendar's name, Copy link, the tabs). It only
        shows on the page of the calendar it has loaded, which it reads from the address.
      </p>
      <KitThemed>
        <div class="flex flex-wrap gap-8">
          <div class="w-80 max-w-full"><CalendarSidebarDateTab /></div>
          <div class="w-80 max-w-full"><CalendarSidebarMathTab /></div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Current date (the selected day)</h3>
      <KitThemed><CalendarCurrentDate /></KitThemed>
    </div>
  </KitSection>
</template>
