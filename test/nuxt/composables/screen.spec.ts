import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { effectScope, nextTick } from "vue"
import { CalendarStateMonthlyLayout } from "#components"
import { calendar, claims, GM_ID } from "../fixtures"
import { setWindowWidth } from "../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  vi.restoreAllMocks()
  setWindowWidth(1024)
})

/** `useScreen()` in a scope of its own, as a component would hold it, with its widths */
function useScreenInScope() {
  const scope = effectScope()
  const screen = scope.run(() => useScreen())!
  return { ...screen, stop: () => scope.stop() }
}

describe("useScreen", () => {
  it("gives every caller the same media queries", () => {
    const first = useScreenInScope()
    const second = useScreenInScope()

    expect(second.isMd).toBe(first.isMd)
    expect(second.isLg).toBe(first.isLg)
    first.stop()
    second.stop()
  })

  it("follows the window's width", async () => {
    const { isMd, isLg, stop } = useScreenInScope()
    // VueUse listens to the media queries' changes once the effects have run
    await nextTick()

    // Wider first: happy-dom only tells a media query's change once it has seen it match
    for (const [width, expected] of [
      [1280, [true, true]],
      [800, [true, false]],
      [500, [false, false]],
      [1280, [true, true]]
    ] as const) {
      setWindowWidth(width)
      await nextTick()
      expect([isMd.value, isLg.value]).toEqual(expected)
    }
    stop()
  })

  it("adds no media query as it is read", () => {
    const { isMd, isLg, stop } = useScreenInScope()
    const matchMedia = vi.spyOn(window, "matchMedia")

    for (let read = 0; read < 20; read++) void (isMd.value && isLg.value)

    expect(matchMedia).not.toHaveBeenCalled()
    stop()
  })
})

describe("month view, for its GM", () => {
  // Each day tile read the width in its template, through a getter creating a media query at
  // each read: one per tile on mount, and more at each re-render
  it("adds no media query per day, nor at each resize", async () => {
    setWindowWidth(1440)
    const matchMedia = vi.spyOn(window, "matchMedia")
    user.value = claims(GM_ID)
    const store = useCalendar()
    store.setActiveCalendar(calendar())
    store.setViewType("month")
    store.jumpToDefaultDate()
    mounted = await mountSuspended(CalendarStateMonthlyLayout)
    await nextTick()

    // The GM's create overlays are drawn, from the width
    expect(store.isReadOnly).toBe(false)
    // Two shared media queries, md and lg, rather than one per day
    const onMount = matchMedia.mock.calls.length
    expect(onMount).toBeLessThanOrEqual(2)

    for (const width of [800, 1440, 800, 1440]) {
      setWindowWidth(width)
      await nextTick()
    }
    expect(matchMedia).toHaveBeenCalledTimes(onMount)
  })
})
