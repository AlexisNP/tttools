import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { getQuery, readBody } from "h3"
import type {
  CalendarReview,
  HiddenItem,
  ModerationHistoryEntry,
  ValidationQueue
} from "@@/models/Moderation"
import ValidationPage from "#layers/moderation/app/pages/admin/validation.vue"
import HiddenPage from "#layers/moderation/app/pages/admin/hidden.vue"
import HistoryPage from "#layers/moderation/app/pages/admin/history.vue"
import CalendarPage from "#layers/moderation/app/pages/admin/calendars/[id].vue"
import { claims, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined

const DAY = 86_400_000
const OWNER_ID = "00000000-0000-4000-8000-00000000a001"
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()

beforeEach(() => {
  user.value = { ...claims(OTHER_USER_ID), user_role: "moderator" }
  registerEndpoint("/api/admin/summary", () => ({
    openReports: 1,
    openReportItems: 1,
    waitingForReview: 2,
    reviewRequests: 1,
    hidden: 1
  }))
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("validation page", () => {
  it("goes to the last page of each list from past the end", async () => {
    const queries: Record<string, unknown>[] = []
    registerEndpoint("/api/admin/validation", (event) => {
      const { page, editedPage } = getQuery(event)
      queries.push({ page, editedPage })
      return {
        requests: [],
        waiting: { items: [], total: 45, page: Number(page), pageSize: 20 },
        edited: { items: [], total: 0, page: Number(editedPage), pageSize: 20 }
      }
    })
    mounted = await mountSuspended(ValidationPage, {
      route: "/admin/validation?page=9&editedPage=4",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(queries.at(-1)).toEqual({ page: "3", editedPage: "1" }))
    expect(useRoute().query).toEqual({ page: "3" })
  })

  it("lists the review requests and the calendars waiting for review", async () => {
    const queue: ValidationQueue = {
      requests: [
        {
          target: "world",
          targetId: 4,
          title: "Ironhold",
          calendar: null,
          world: null,
          moderation: {
            hiddenAt: ago(8 * DAY),
            note: "<p>Names a real person.</p>",
            reviewRequestedAt: ago(DAY)
          },
          decidedBy: "Yanis",
          editedSinceDecision: true
        },
        {
          target: "character",
          targetId: 31,
          title: "Ysolde Marrow",
          calendar: null,
          world: { id: 7, name: "Vel" },
          moderation: { hiddenAt: ago(DAY), reviewRequestedAt: ago(DAY / 2) },
          decidedBy: null,
          editedSinceDecision: false
        }
      ],
      waiting: {
        items: [
          {
            id: 11,
            shortId: "coast",
            name: "Shattered Coast reckoning",
            createdAt: ago(5 * DAY),
            updatedAt: null,
            reviewStatus: "pending",
            reviewedAt: null,
            editedSinceReview: false,
            eventNb: 42,
            world: { id: 2, name: "Shattered Coast", owner: { username: "coastkeeper" } },
            openReports: { world: 2, calendar: 0, events: 1 }
          }
        ],
        total: 1,
        page: 1,
        pageSize: 20
      },
      edited: {
        items: [
          {
            id: 12,
            shortId: "sun",
            name: "Sun and harvest",
            createdAt: ago(DAY / 4),
            updatedAt: null,
            reviewStatus: "approved",
            reviewedAt: ago(DAY),
            editedSinceReview: true,
            eventNb: 9,
            world: { id: 3, name: "Greenmoor", owner: null },
            openReports: { world: 0, calendar: 0, events: 0 }
          }
        ],
        total: 1,
        page: 1,
        pageSize: 20
      }
    }
    registerEndpoint("/api/admin/validation", () => queue)
    mounted = await mountSuspended(ValidationPage, {
      route: "/admin/validation",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(allByTestId("validation-waiting")).toHaveLength(1))

    const [request, character] = allByTestId("validation-request")
    expect(request!.querySelector("a")!.getAttribute("href")).toBe("/admin/reports/world/4")
    expect(text(request)).toContain("Names a real person.")
    expect(text(request)).toMatch(/Hidden by Yanis on /)
    expect(text(request)).toContain("Yesterday at")
    expect(text(request)).toContain("Edited since then")

    expect(text(character)).toContain("Character of the world Vel")
    expect(character!.querySelector("a")!.getAttribute("href")).toBe("/admin/reports/character/31")

    const [coast] = allByTestId("validation-waiting")
    const [sun] = allByTestId("validation-edited")
    expect(coast!.querySelector("a")!.getAttribute("href")).toBe("/admin/calendars/11")
    expect(text(coast)).toContain("Shattered Coast, by coastkeeper")
    expect(text(coast)).toContain("5 days ago")
    expect(text(coast)).toContain("42")
    expect(text(coast)).toContain("World reported twice")
    expect(text(coast)).toContain("1 event reported")
    expect(text(sun)).toContain("Greenmoor, by a deleted account")
    expect(text(sun)).toContain("yesterday")
    expect(text(document.body)).toContain("Waiting for review, 1")
    expect(text(document.body)).toContain("Edited since review, 1")
  })
})

describe("taken down page", () => {
  const hidden: HiddenItem = {
    target: "world",
    targetId: 4,
    title: "Ironhold",
    shortId: null,
    owner: "ashgrove",
    calendarNb: 2,
    calendar: null,
    world: null,
    moderation: {
      hiddenAt: ago(8 * DAY),
      note: "<p>Names a real person.</p>",
      reviewRequestedAt: ago(DAY)
    },
    hiddenBy: "Yanis"
  }

  it("lists hidden items and restores one", async () => {
    const bodies: unknown[] = []
    registerEndpoint("/api/admin/hidden", () => ({
      items: [hidden],
      total: 1,
      page: 1,
      pageSize: 20
    }))
    registerEndpoint("/api/admin/moderate", {
      method: "POST",
      handler: async (event) => {
        bodies.push(await readBody(event))
        return { id: 1, action: "restore", target: "world", targetId: 4, note: null }
      }
    })
    mounted = await mountSuspended(HiddenPage, { route: "/admin/hidden", attachTo: document.body })
    await vi.waitFor(() => expect(allByTestId("hidden-item")).toHaveLength(1))

    const row = allByTestId("hidden-item")[0]!
    expect(text(row)).toContain("World of ashgrove, with its 2 calendars")
    expect(text(row)).toContain("Names a real person.")
    expect(text(row)).toMatch(/, by Yanis/)
    expect(text(row)).toContain("Review requested yesterday")

    const restore = byTestId("hidden-restore")!
    expect(restore.getAttribute("aria-label")).toBe("Restore Ironhold")
    restore.click()
    await vi.waitFor(() =>
      expect(bodies).toEqual([{ target: "world", targetId: 4, action: "restore" }])
    )
  })

  it("places a hidden character in its world", async () => {
    const character: HiddenItem = {
      ...hidden,
      target: "character",
      targetId: 31,
      title: "Ysolde Marrow",
      shortId: "ysolde",
      calendarNb: null,
      world: { id: 7, name: "Vel" }
    }
    registerEndpoint("/api/admin/hidden", () => ({
      items: [character, { ...character, targetId: 32, world: null }],
      total: 2,
      page: 1,
      pageSize: 20
    }))
    mounted = await mountSuspended(HiddenPage, { route: "/admin/hidden", attachTo: document.body })
    await vi.waitFor(() => expect(allByTestId("hidden-item")).toHaveLength(2))

    const [placed, lost] = allByTestId("hidden-item").map((row) => row.querySelector("th")!)
    expect(text(placed)).toBe("Ysolde MarrowCharacter of the world Vel")
    expect(placed!.querySelector("a")!.getAttribute("href")).toBe("/admin/reports/character/31")
    expect(text(lost)).toBe("Ysolde MarrowCharacter")
  })

  it("goes back a page once the last item of a page is restored", async () => {
    let restored = false
    registerEndpoint("/api/admin/hidden", (event) => {
      const page = Number(getQuery(event).page)
      const items = page === 1 || !restored ? [hidden] : []
      return { items, total: restored ? 20 : 21, page, pageSize: 20 }
    })
    registerEndpoint("/api/admin/moderate", {
      method: "POST",
      handler: () => {
        restored = true
        return { id: 1, action: "restore", target: "world", targetId: 4, note: null }
      }
    })
    mounted = await mountSuspended(HiddenPage, {
      route: "/admin/hidden?page=2",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(allByTestId("hidden-item")).toHaveLength(1))
    byTestId("hidden-restore")!.click()

    await vi.waitFor(() => expect(useRoute().query.page).toBeUndefined())
    await vi.waitFor(() => expect(allByTestId("hidden-item")).toHaveLength(1))
    expect(byTestId("hidden-empty")).toBeNull()
  })

  it("says when nothing is hidden", async () => {
    registerEndpoint("/api/admin/hidden", () => ({ items: [], total: 0, page: 1, pageSize: 20 }))
    mounted = await mountSuspended(HiddenPage, { route: "/admin/hidden", attachTo: document.body })
    await vi.waitFor(() => expect(text(byTestId("hidden-empty"))).toBe("Nothing is hidden."))
  })
})

describe("history page", () => {
  const entry = (
    id: number,
    createdAt: string,
    note: string | null = null
  ): ModerationHistoryEntry => ({
    id,
    action: "hide",
    target: "event",
    targetId: id,
    note,
    banReasons: null,
    banExpiresAt: null,
    removedName: null,
    createdAt,
    actor: { username: "Morgane" },
    owner: null,
    world: null,
    calendar: null,
    event: { id, title: `Event ${id}` },
    character: null
  })

  it("names an account by its public name, or its e-mail address without one", async () => {
    const account = (id: number, owner: ModerationHistoryEntry["owner"]) => ({
      ...entry(id, "2026-01-02T10:00:00Z"),
      action: "remove_name" as const,
      target: "account" as const,
      targetId: null,
      note: null,
      removedName: "Crude <b>name</b>",
      owner,
      event: null
    })
    registerEndpoint("/api/admin/history", () => ({
      items: [
        account(2, { id: OWNER_ID, username: "river@example.org", profile: { name: null } }),
        account(1, { username: "wren@example.org", profile: { name: "Wren Dale" } })
      ],
      total: 2,
      page: 1,
      pageSize: 20
    }))
    const history = await mountSuspended(HistoryPage, { attachTo: document.body })
    mounted = history

    expect(history.text()).toContain(
      'Morgane removed the public name of the account "river@example.org".'
    )
    expect(history.text()).toContain('Morgane removed the public name of the account "Wren Dale".')
    expect(allByTestId("see-account").map((link) => link.getAttribute("href"))).toEqual([
      `/admin/accounts/${OWNER_ID}`
    ])
    expect(text(byTestId("removed-name"))).toBe('The name was "Crude <b>name</b>".')
  })

  it("tells how long an account is banned, and why, with a link to it", async () => {
    const decision = (id: number, overrides: Partial<ModerationHistoryEntry>) => ({
      ...entry(id, "2026-01-02T10:00:00Z"),
      target: "account" as const,
      targetId: null,
      owner: { id: OWNER_ID, username: "vel@example.org", profile: { name: "ashgrove" } },
      event: null,
      ...overrides
    })
    registerEndpoint("/api/admin/history", () => ({
      items: [
        decision(4, { action: "unban" }),
        decision(3, { action: "ban", banReasons: ["spam"] }),
        decision(2, {
          action: "ban",
          banReasons: ["insults"],
          banExpiresAt: "2026-01-03T10:00:00Z",
          note: "<p>Insults in <b>two</b> calendars.</p>"
        }),
        decision(1, {
          action: "ban",
          banReasons: ["personal_data", "harassment"],
          banExpiresAt: "2027-01-21T12:00:00Z"
        })
      ],
      total: 4,
      page: 1,
      pageSize: 20
    }))
    const history = await mountSuspended(HistoryPage, { attachTo: document.body })
    mounted = history

    expect(history.text()).toContain('Morgane lifted the ban on the account "ashgrove".')
    expect(history.text()).toContain('Morgane banned the account "ashgrove" for good, for spam.')
    expect(history.text()).toMatch(
      /Morgane banned the account "ashgrove" until (January 21, 2027|21 January 2027), for personal data and harassment\./
    )
    expect(text(allByTestId("history-entry")[2])).toMatch(
      /"ashgrove" until January 3, 2026 at \d{1,2}:00 [AP]M, for insults\. See the account ?Insults in two calendars\.$/
    )
    expect(allByTestId("history-entry")[2]!.querySelector("b")!.textContent).toBe("two")
    expect(allByTestId("see-account").map((link) => link.getAttribute("href"))).toEqual(
      Array(4).fill(`/admin/accounts/${OWNER_ID}`)
    )
  })

  it("groups the actions by day and loads older ones", async () => {
    const pages: unknown[] = []
    registerEndpoint("/api/admin/history", (event) => {
      const { page } = getQuery(event)
      pages.push(page)
      return page === "2"
        ? { items: [entry(1, "2026-01-02T10:00:00Z")], total: 3, page: 2, pageSize: 2 }
        : {
            items: [entry(3, new Date().toISOString(), "<p>Spam</p>"), entry(2, ago(DAY))],
            total: 3,
            page: 1,
            pageSize: 2
          }
    })
    mounted = await mountSuspended(HistoryPage, {
      route: "/admin/history",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(allByTestId("history-day")).toHaveLength(2))

    const days = allByTestId("history-day")
    expect(text(days[0]!.querySelector("h2"))).toBe("Today")
    expect(text(days[0])).toContain('Morgane hid the event "Event 3".')
    expect(text(days[0])).toContain("Spam")
    expect(text(days[1]!.querySelector("h2"))).toBe("Yesterday")

    byTestId("history-older")!.click()
    await vi.waitFor(() => expect(allByTestId("history-day")).toHaveLength(3))
    expect(text(allByTestId("history-day")[2]!.querySelector("h2"))).toBe("January 2, 2026")
    expect(byTestId("history-older")).toBeNull()
  })
})

describe("calendar review page", () => {
  const review = (): CalendarReview => ({
    calendar: {
      id: 11,
      shortId: "coast",
      name: "Shattered Coast reckoning",
      listOnExplore: true,
      today: { day: 14, month: 1, year: 1452 },
      months: [
        { name: "Brumelune", days: 30, position: 1 },
        { name: "Sidore", days: 30, position: 0 },
        { name: "Festival", days: 5, position: 2, kind: "extra" }
      ],
      weekdays: ["a", "b", "c", "d", "e", "f", "g"],
      seasons: [{}, {}],
      eras: [],
      moonNb: [{ count: 1 }],
      createdAt: ago(5 * DAY),
      updatedAt: ago(5 * DAY),
      moderation: { reviewStatus: "pending" },
      editedSinceReview: false,
      world: {
        id: 2,
        name: "Shattered Coast",
        description: "<p>Drowned keeps</p>",
        bannerPath: null,
        moderation: null,
        gmId: OWNER_ID,
        owner: { username: "coast@example.org", profile: { name: "coastkeeper" } }
      }
    },
    events: [
      {
        id: 1,
        title: "Feast of Lanterns",
        startDate: { day: 14, month: 1, year: 1452 },
        category: { id: 1, name: "fête", color: "teal" }
      }
    ],
    lastDecision: null,
    openReports: { world: [{ reason: "copyright", count: 2 }], calendar: [], events: 1 }
  })

  it("shows the calendar, its world and its reports", async () => {
    registerEndpoint("/api/admin/calendars/11", () => review())
    mounted = await mountSuspended(CalendarPage, {
      route: "/admin/calendars/11",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(byTestId("calendar-review-intro")).not.toBeNull())

    expect(text(byTestId("calendar-review-intro"))).toBe("Created 5 days ago by coastkeeper.")
    expect(byTestId("owner-link")!.getAttribute("href")).toBe(`/admin/accounts/${OWNER_ID}`)
    expect(text(byTestId("calendar-review-world"))).toContain("Drowned keeps")
    expect(text(byTestId("calendar-review-world-reports"))).toBe(
      "This world was reported twice: someone else's work. See the reports"
    )
    expect(text(byTestId("calendar-review-event-reports"))).toContain(
      "1 event of this calendar is reported."
    )
    expect(text(byTestId("calendar-review-summary"))).toBe(
      "2 months, weeks of 7 days, 2 seasons, and 1 moon. Today in this world is 14 Brumelune 1452."
    )
    expect(byTestId("calendar-review-open")!.getAttribute("href")).toBe("/calendars/coast")
    const event = byTestId("calendar-review-event")!
    expect(text(event.children[0])).toBe("Feast of Lanterns")
    expect(event.children[0]!.classList).toContain("element-teal")
    expect(text(event.children[1])).toBe("14 Brumelune 1452")
    expect(byTestId("calendar-approve")).not.toBeNull()
  })

  it("approves without a note, and asks for one before not listing", async () => {
    const bodies: unknown[] = []
    registerEndpoint("/api/admin/calendars/11", () => review())
    registerEndpoint("/api/admin/moderate", {
      method: "POST",
      handler: async (event) => {
        bodies.push(await readBody(event))
        return { id: 1, action: "approve", target: "calendar", targetId: 11, note: null }
      }
    })
    mounted = await mountSuspended(CalendarPage, {
      route: "/admin/calendars/11",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(byTestId("calendar-reject")).not.toBeNull())

    byTestId("calendar-reject")!.click()
    await flushPromises()
    expect(text(byTestId("calendar-note-error"))).toBe("Write a note. The owner reads it.")
    expect(bodies).toEqual([])

    byTestId("calendar-approve")!.click()
    await vi.waitFor(() =>
      expect(bodies).toEqual([{ target: "calendar", targetId: 11, action: "approve" }])
    )
  })

  it("offers no review of a calendar its owner does not list, unless they asked for one", async () => {
    const data = review()
    data.calendar!.listOnExplore = false
    registerEndpoint("/api/admin/calendars/11", () => data)
    const mountPage = async () => {
      mounted = await mountSuspended(CalendarPage, {
        route: "/admin/calendars/11",
        attachTo: document.body
      })
      await vi.waitFor(() => expect(byTestId("calendar-review-status")).not.toBeNull())
      expect(text(byTestId("calendar-review-status"))).toBe(
        "Its owner does not list it on Explore."
      )
      expect(byTestId("calendar-hide")).not.toBeNull()
    }

    await mountPage()
    expect(byTestId("calendar-approve")).toBeNull()
    expect(byTestId("calendar-reject")).toBeNull()
    expect(text(document.getElementById("calendar-note-hint"))).toContain(
      "Write a note to hide it."
    )

    mounted!.unmount()
    clearNuxtData()
    data.calendar!.moderation = {
      reviewStatus: "rejected",
      reviewRequestedAt: "2026-12-02T10:00:00Z"
    }
    await mountPage()
    expect(byTestId("calendar-approve")).not.toBeNull()
  })

  it("says when the calendar is listed", async () => {
    const data = review()
    data.calendar!.moderation = { reviewStatus: "approved", reviewedAt: "2026-12-01T10:00:00Z" }
    registerEndpoint("/api/admin/calendars/11", () => data)
    mounted = await mountSuspended(CalendarPage, {
      route: "/admin/calendars/11",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(byTestId("calendar-review-status")).not.toBeNull())

    expect(text(byTestId("calendar-review-status"))).toMatch(/^Listed on Explore since /)
    expect(byTestId("calendar-approve")).toBeNull()
  })
})
