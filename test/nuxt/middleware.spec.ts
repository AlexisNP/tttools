import { beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport } from "@nuxt/test-utils/runtime"
import { createPinia, setActivePinia } from "pinia"
import type { RouteLocationNormalized } from "vue-router"
import authGuard from "~/middleware/authGuard"
import resetMenu from "~/middleware/resetMenu"
import sidebar from "~/middleware/sidebar.global"
import { claims, GM_ID } from "./fixtures"
import { setWindowWidth } from "./helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<ReturnType<typeof claims> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const route = { path: "/my/" } as RouteLocationNormalized
const run = (middleware: typeof authGuard) => middleware(route, route)

beforeEach(() => {
  setActivePinia(createPinia())
  user.value = null
})

describe("authGuard middleware", () => {
  it("aborts the navigation for visitors", async () => {
    expect(await run(authGuard)).toBe(false)
  })

  it("lets logged-in users through", async () => {
    user.value = claims(GM_ID)

    expect(await run(authGuard)).toBeUndefined()
  })
})

describe("resetMenu middleware", () => {
  it("empties the sidebar menu", async () => {
    const ui = useUiStore()
    ui.setCurrentMenu([{ label: "Calendars" }] as never)

    await run(resetMenu)

    expect(ui.currentMenu).toEqual([])
  })
})

describe("sidebar middleware", () => {
  it("closes the sidebar on navigation (small screens)", async () => {
    const ui = useUiStore()
    ui.isSidebarOpened = true
    setWindowWidth(500)

    await run(sidebar)

    expect(ui.isSidebarOpened).toBe(false)
    setWindowWidth(1024)
  })
})
