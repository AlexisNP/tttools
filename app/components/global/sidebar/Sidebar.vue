<script lang="ts" setup>
import { breakpointsTailwind } from "@vueuse/core"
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
const isWide = useBreakpoints(breakpointsTailwind).greaterOrEqual("lg")
</script>

<template>
  <nav
    ref="sidebarRef"
    :class="
      cn(
        [
          'min-w-32 max-md:hidden relative isolate px-2 py-4 bg-background transition-colors',
          'grid grid-cols-1 grid-rows-[1fr_auto] justify-between lg:w-48',
          hasCalendar && 'lg:w-80 lg:min-h-0'
        ], // Base appearance
        ['after:opacity-50 after:contrast-125 dark:after:opacity-75'], // After styling
        ['border-r border-r-border dark:border-r-border'] // Colours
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
    <UiSheetContent
      side="left"
      :class="
        cn(
          'p-2 gap-4',
          hasCalendar ? '' : ''
        )
      "
    >
      <UiSheetHeader />

      <SidebarMenu />

      <div v-if="hasCalendar" class="min-h-0 overflow-y-auto px-1 pb-2">
        <CalendarSidebarPanel />
      </div>

      <SidebarFooter />
    </UiSheetContent>
  </UiSheet>
</template>
