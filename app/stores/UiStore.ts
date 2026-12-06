import { breakpointsTailwind } from "@vueuse/core"
import type { SidebarMenuItem } from "~/components/global/sidebar/SidebarProps"

const breakpoints = useBreakpoints(breakpointsTailwind)

/** A width the sidebar is shown from, rather than opened as a sheet */
export type SidebarBreakpoint = "md" | "lg"

export const useUiStore = defineStore("ui", () => {
  const currentMenu = ref<SidebarMenuItem[]>([])
  const isSidebarOpened = ref<boolean>(false)

  function setCurrentMenu(items: SidebarMenuItem[]) {
    currentMenu.value = items
  }

  function resetMenu() {
    currentMenu.value = []
  }

  /**
   * The sidebar opens as a sheet below `below`, the width it is shown from: md for its menu,
   * lg on a calendar's page for the calendar's date tools (see `Sidebar`)
   */
  function openSidebar(below: SidebarBreakpoint = "md") {
    if (breakpoints.isGreater(below)) return

    isSidebarOpened.value = true
  }

  /** Closes the sheet, whatever the width (a page change closes it, see the sidebar middleware) */
  function closeSidebar() {
    isSidebarOpened.value = false
  }

  function toggleSidebar(below: SidebarBreakpoint = "md") {
    if (breakpoints.isGreater(below)) return

    isSidebarOpened.value = !isSidebarOpened.value
  }

  // Past either width, the sheet may have nothing left to show
  watch([breakpoints.md, breakpoints.lg], () => {
    isSidebarOpened.value = false
  })

  return {
    currentMenu,
    setCurrentMenu,
    resetMenu,
    isSidebarOpened,
    openSidebar,
    closeSidebar,
    toggleSidebar
  }
})
