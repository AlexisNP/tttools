import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { createPinia, setActivePinia } from "pinia"
import { setWindowWidth } from "../helpers"

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  setWindowWidth(1024)
})

describe("useUiStore", () => {
  it("sets and resets the sidebar menu", () => {
    const store = useUiStore()
    const items = [{ label: "Calendars", to: "/my/calendars" }] as never

    store.setCurrentMenu(items)
    expect(store.currentMenu).toEqual(items)

    store.resetMenu()
    expect(store.currentMenu).toEqual([])
  })

  it("opens, closes and toggles the sidebar on small screens", () => {
    setWindowWidth(500)
    const store = useUiStore()

    store.openSidebar()
    expect(store.isSidebarOpened).toBe(true)

    store.closeSidebar()
    expect(store.isSidebarOpened).toBe(false)

    store.toggleSidebar()
    expect(store.isSidebarOpened).toBe(true)
  })

  it("opens the sidebar up to lg when asked, as on a calendar's page", () => {
    setWindowWidth(900)
    const store = useUiStore()

    store.openSidebar()
    expect(store.isSidebarOpened).toBe(false)
    store.openSidebar("lg")
    expect(store.isSidebarOpened).toBe(true)
    store.toggleSidebar("lg")
    expect(store.isSidebarOpened).toBe(false)
  })

  it("closes the sidebar at any width", () => {
    setWindowWidth(900)
    const store = useUiStore()
    store.openSidebar("lg")

    setWindowWidth(1280)
    store.closeSidebar()
    expect(store.isSidebarOpened).toBe(false)
  })

  it("ignores sidebar toggles on large screens, where it is always visible", () => {
    setWindowWidth(1280)
    const store = useUiStore()

    store.openSidebar()
    store.toggleSidebar()
    expect(store.isSidebarOpened).toBe(false)
  })
})
