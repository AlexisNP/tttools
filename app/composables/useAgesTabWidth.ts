const SIDEBAR_WIDTH = 320
const GAP = 12

export function useAgesTabWidth() {
  const route = useRoute()
  const { isLg } = useScreen()
  const { sidebarTab, hasCharacterAges } = storeToRefs(useCalendar())

  return computed<number>(() => {
    const isOpen = sidebarTab.value === "ages" && hasCharacterAges.value
    return isLg.value && route.meta.calendarSidebar && isOpen ? SIDEBAR_WIDTH + GAP : 0
  })
}
