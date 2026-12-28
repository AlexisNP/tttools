import { beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { claims, GM_ID, OTHER_USER_ID } from "../fixtures"

const { user, navigateTo } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null), navigateTo: vi.fn() }
})
mockNuxtImport("useSupabaseUser", () => () => user)
mockNuxtImport("navigateTo", () => navigateTo)

const mountWith = (leave?: () => unknown) =>
  mountSuspended({
    setup: () => useLeaveOnSignOut(leave),
    render: () => null
  })

describe("useLeaveOnSignOut", () => {
  beforeEach(() => {
    navigateTo.mockClear()
    user.value = claims(GM_ID)
  })

  it("goes home once the user signs out, and not when the account changes", async () => {
    const page = await mountWith()
    user.value = claims(OTHER_USER_ID)
    await nextTick()
    expect(navigateTo).not.toHaveBeenCalled()

    user.value = null
    await nextTick()
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith("/")
    page.unmount()
  })

  it("leaves the page's own way when it has one", async () => {
    const leave = vi.fn()
    const page = await mountWith(leave)
    user.value = null
    await nextTick()
    expect(leave).toHaveBeenCalledOnce()
    expect(navigateTo).not.toHaveBeenCalled()
    page.unmount()
  })

  it("does nothing once the page is gone", async () => {
    const page = await mountWith()
    page.unmount()
    user.value = null
    await nextTick()
    expect(navigateTo).not.toHaveBeenCalled()
  })
})
