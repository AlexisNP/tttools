<script lang="ts" setup>
import { cn } from "@/lib/utils"

const { isSidebarOpened } = storeToRefs(useUiStore())

const route = useRoute()

/**
 * On a calendar's page, from lg, the sidebar is wider and holds the calendar's date tools; below
 * lg, they open in the sheet (from the calendar's menu), and the sidebar stays narrow. The page
 * says so, so that the server already renders the sidebar at its width. The tools themselves are
 * only drawn in the browser: the server renders the sidebar before the page has loaded its
 * calendar.
 */
const hasCalendar = computed(() => !!route.meta.calendarSidebar)

/** Below lg the tools are in the sheet instead: one panel at a time, whatever the width */
const { isLg: isWide } = useScreen()
</script>

<template>
  <nav
    ref="sidebarRef"
    :aria-label="$t('ui.sidebarMenu.label')"
    :class="
      cn(
        'min-w-32 max-md:hidden relative isolate px-2 py-4 bg-card border-r border-border',
        'grid grid-cols-1 grid-rows-[1fr_auto] justify-between lg:w-48',
        hasCalendar && 'lg:w-80 lg:min-h-0'
      )
    "
  >
    <!-- <SidebarMenu /> -->

    <div v-if="hasCalendar" class="max-lg:hidden min-h-0 overflow-y-auto px-1 pb-2">
      <ClientOnly>
        <CalendarSidebarPanel v-if="isWide" />
      </ClientOnly>
    </div>

    <SidebarFooter />
  </nav>

  <UiSheet v-model:open="isSidebarOpened">
    <UiSheetContent side="left" class="gap-4 p-2" :aria-describedby="undefined">
      <UiSheetHeader>
        <UiSheetTitle class="sr-only">{{ $t("ui.sidebarMenu.toggle") }}</UiSheetTitle>
      </UiSheetHeader>

      <SidebarMenu />

      <div v-if="hasCalendar" class="min-h-0 overflow-y-auto px-1 pb-2">
        <CalendarSidebarPanel />
      </div>

      <SidebarFooter />
    </UiSheetContent>
  </UiSheet>
</template>
