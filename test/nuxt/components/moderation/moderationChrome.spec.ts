import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { defineComponent, h, ref } from "vue"
import { ColumnFilter, CountBadge, ModerationSidebarLink, SidebarMenu } from "#components"
import { claims, OTHER_USER_ID } from "../../fixtures"
import { byTestId } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined

beforeEach(() => {
  registerEndpoint("/api/admin/summary", () => ({
    openReports: 7,
    openReportItems: 4,
    waitingForReview: 3,
    reviewRequests: 2,
    hidden: 2
  }))
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("sidebar menu", () => {
  const links = () =>
    [...document.body.querySelectorAll("a")].map((a) => [
      a.textContent!.trim(),
      a.getAttribute("href"),
      a.getAttribute("aria-current")
    ])

  it("lists the public pages, then the projects, then moderation", async () => {
    user.value = { ...claims(OTHER_USER_ID), user_role: "moderator" }
    mounted = await mountSuspended(SidebarMenu, { route: "/about", attachTo: document.body })

    expect(links()).toEqual([
      ["Home", "/", null],
      ["Explore", "/explore", null],
      ["About", "/about", "page"],
      ["Projects", "/my", null],
      ["Moderation", "/admin", null]
    ])
  })

  it("gives visitors the public pages too, on a shared calendar", async () => {
    mounted = await mountSuspended(SidebarMenu, { route: "/explore", attachTo: document.body })

    expect(links().map(([name]) => name)).toEqual(["Home", "Explore", "About", "Projects"])
  })

  it("has no moderation link for other users", async () => {
    user.value = claims(OTHER_USER_ID)
    mounted = await mountSuspended(SidebarMenu, { attachTo: document.body })

    expect(byTestId("moderation-sidebar")).toBeNull()
  })

  it("lists the moderation pages on their own pages, with their counts", async () => {
    user.value = { ...claims(OTHER_USER_ID), user_role: "moderator" }
    mounted = await mountSuspended(SidebarMenu, { route: "/admin", attachTo: document.body })
    await vi.waitFor(() => expect(byTestId("moderation-sidebar-reports")!.textContent).toMatch(/7/))

    const pages = document.body.querySelector('ul[aria-label="Moderation pages"]')!
    const names = [...pages.querySelectorAll("a")].map((a) =>
      a.textContent!.replace(/\s+/g, " ").trim()
    )
    expect(names).toEqual([
      "Overview",
      "Reports 7",
      "Validation 5",
      "Taken down 2",
      "Accounts",
      "History"
    ])
    expect(byTestId("moderation-sidebar-reports")!.getAttribute("href")).toBe("/admin/reports")
  })

  it("lists the announcement for admins", async () => {
    user.value = { ...claims(OTHER_USER_ID), user_role: "admin" }
    mounted = await mountSuspended(SidebarMenu, { route: "/admin", attachTo: document.body })

    const link = byTestId("moderation-sidebar-announcement")!
    expect([link.textContent!.trim(), link.getAttribute("href")]).toEqual([
      "Announcement",
      "/admin/announcement"
    ])
  })

  it("only shows the moderation link on other pages", async () => {
    user.value = { ...claims(OTHER_USER_ID), user_role: "moderator" }
    mounted = await mountSuspended(SidebarMenu, { route: "/about", attachTo: document.body })

    expect(byTestId("moderation-sidebar")!.querySelector("a")!.getAttribute("href")).toBe("/admin")
    expect(byTestId("moderation-sidebar-reports")).toBeNull()
  })

  it.each([
    [true, null],
    [false, "reports"]
  ] as const)("shows its pages or not as told (expanded: %s)", async (expanded, current) => {
    mounted = await mountSuspended(ModerationSidebarLink, {
      props: { expanded, current },
      attachTo: document.body
    })

    expect(byTestId("moderation-sidebar-reports") !== null).toBe(expanded)
  })

  it("marks the section it is given, without fetching when given the counts", async () => {
    mounted = await mountSuspended(ModerationSidebarLink, {
      props: {
        summary: {
          openReports: 1,
          openReportItems: 1,
          waitingForReview: 0,
          reviewRequests: 0,
          hidden: 0
        },
        current: "validation"
      },
      attachTo: document.body
    })

    expect(byTestId("moderation-sidebar-validation")!.getAttribute("aria-current")).toBe("page")
    expect(byTestId("moderation-sidebar-reports")!.getAttribute("aria-current")).toBeNull()
    expect(byTestId("moderation-sidebar-reports")!.textContent).toContain("1")
  })
})

describe("count badge", () => {
  it("is hidden from screen readers in a corner, read inline", async () => {
    mounted = await mountSuspended(CountBadge, { props: { count: 3 }, attachTo: document.body })
    expect(byTestId("count-badge")!.getAttribute("aria-hidden")).toBe("true")
    mounted.unmount()
    document.body.innerHTML = ""

    mounted = await mountSuspended(CountBadge, {
      props: { count: 3, inline: true },
      attachTo: document.body
    })
    expect(byTestId("count-badge")!.getAttribute("aria-hidden")).toBeNull()
    expect(byTestId("count-badge")!.className).not.toContain("absolute")
  })
})

describe("column filter", () => {
  const chosen = ref<string[]>([])
  const Host = defineComponent({
    setup: () => () =>
      h(ColumnFilter, {
        modelValue: chosen.value,
        "onUpdate:modelValue": (value: string[]) => (chosen.value = value),
        label: "Filter by type",
        placeholder: "Search a type",
        empty: "No type found.",
        groups: [
          {
            key: "types",
            heading: "Types",
            options: [
              { value: "world", label: "Worlds" },
              { value: "event", label: "Events" }
            ]
          }
        ]
      })
  })

  async function openFilter() {
    mounted = await mountSuspended(Host, { attachTo: document.body })
    const trigger = byTestId("column-filter")!
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await vi.waitFor(() => expect(document.body.querySelector('[role="dialog"]')).not.toBeNull())
    return trigger
  }

  beforeEach(() => {
    chosen.value = []
  })

  it("names its funnel and opens a list of the column's values", async () => {
    const trigger = await openFilter()

    expect(trigger.getAttribute("aria-label")).toBe("Filter by type")
    expect(trigger.getAttribute("aria-expanded")).toBe("true")
    expect(byTestId("column-filter-world")!.textContent).toContain("Worlds")
    expect(byTestId("column-filter-event")!.textContent).toContain("Events")
  })

  it("chooses several values, and shows the funnel filled while one is chosen", async () => {
    const trigger = await openFilter()
    expect(trigger.hasAttribute("data-filtered")).toBe(false)

    byTestId("column-filter-event")!.click()
    await flushPromises()
    byTestId("column-filter-world")!.click()
    await flushPromises()

    expect(chosen.value).toEqual(["event", "world"])
    expect(trigger.hasAttribute("data-filtered")).toBe(true)
  })
})
