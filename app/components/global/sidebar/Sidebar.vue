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
          'max-md:hidden relative isolate p-2 grid gap-4 bg-background transition-colors',
          'w-fit grid-rows-[1fr_auto] justify-center',
          hasCalendar && 'lg:w-80 lg:min-h-0 lg:grid-rows-[auto_1fr_auto] lg:justify-normal'
        ], // Base appearance
        ['after:opacity-50 after:contrast-125 dark:after:opacity-75'], // After styling
        ['border-r-[1px] border-r-border dark:border-r-border'] // Colours
      )
    "
  >
    <SidebarMenu />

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
          'p-2 grid gap-4',
          hasCalendar ? 'grid-rows-[auto_auto_1fr_auto]' : 'grid-rows-[auto_1fr]'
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
