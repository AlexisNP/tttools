import { beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createPinia, setActivePinia } from "pinia"
import { createError } from "h3"
import type { RouteLocationNormalized } from "vue-router"
import authGuard from "~/middleware/authGuard"
import resetMenu from "~/middleware/resetMenu"
import sidebar from "~/middleware/sidebar.global"
import announcer from "#layers/moderation/app/middleware/moderation-admin"
import moderator from "#layers/moderation/app/middleware/moderator"
import { claims, GM_ID, OTHER_USER_ID } from "./fixtures"
import { setWindowWidth } from "./helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<ReturnType<typeof claims> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const route = { path: "/my/" } as RouteLocationNormalized
const run = (middleware: typeof authGuard, to = route) => middleware(to, route)

const navigateTo = vi.hoisted(() => vi.fn((path: string) => path))
mockNuxtImport("navigateTo", () => navigateTo)

beforeEach(() => {
  setActivePinia(createPinia())
  user.value = null
})

describe("authGuard middleware", () => {
  const deletion = { requestedAt: "2026-12-22T10:00:00Z", dueAt: "2027-01-05T10:00:00Z" }
  let answer: () => unknown
  const asked = vi.fn()

  beforeEach(() => {
    clearNuxtState("account-deletion")
    asked.mockClear()
    navigateTo.mockClear()
    answer = () => ({ deletion: null })
    registerEndpoint("/api/account/deletion", () => {
      asked()
      return answer()
    })
  })

  it("aborts the navigation for visitors", async () => {
    expect(await run(authGuard)).toBe(false)
  })

  it("lets logged-in users through", async () => {
    user.value = claims(GM_ID)

    expect(await run(authGuard)).toBeUndefined()
  })

  it("leads a closed account to its page, and nowhere else", async () => {
    user.value = claims(GM_ID)
    answer = () => ({ deletion })

    expect(await run(authGuard)).toBe("/my/account")
    for (const path of ["/my/account", "/my/account/"]) {
      expect(await run(authGuard, { path } as RouteLocationNormalized), path).toBeUndefined()
    }
    expect(navigateTo).toHaveBeenCalledOnce()
  })

  it("asks once per user", async () => {
    user.value = claims(GM_ID)
    await run(authGuard)
    await run(authGuard)
    expect(asked).toHaveBeenCalledOnce()

    user.value = claims(OTHER_USER_ID)
    await run(authGuard)
    expect(asked).toHaveBeenCalledTimes(2)
  })

  it("lets the user through when the API fails", async () => {
    user.value = claims(GM_ID)
    answer = () => {
      throw createError({ statusCode: 500 })
    }

    expect(await run(authGuard)).toBeUndefined()
  })
})

describe("moderator middleware", () => {
  it("shows the not-found page to visitors and other users", async () => {
    const visitor = await run(moderator)
    expect(visitor).toMatchObject({ statusCode: 404, fatal: true })

    user.value = claims(GM_ID)
    expect(await run(moderator)).toMatchObject({ statusCode: 404 })
  })

  it("lets moderators, admins and super admins through", async () => {
    for (const role of ["moderator", "admin", "sa"]) {
      user.value = { ...claims(GM_ID), user_role: role }
      expect(await run(moderator)).toBeUndefined()
    }
  })
})

describe("moderation-admin middleware", () => {
  it("shows the not-found page to visitors, other users and moderators", async () => {
    expect(await run(announcer)).toMatchObject({ statusCode: 404, fatal: true })
    for (const person of [claims(GM_ID), { ...claims(GM_ID), user_role: "moderator" }]) {
      user.value = person
      expect(await run(announcer)).toMatchObject({ statusCode: 404, fatal: true })
    }
  })

  it("lets admins and super admins through", async () => {
    for (const role of ["admin", "sa"]) {
      user.value = { ...claims(GM_ID), user_role: role }
      expect(await run(announcer)).toBeUndefined()
    }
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
