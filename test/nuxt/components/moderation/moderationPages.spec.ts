import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { getQuery, readBody } from "h3"
import type {
  ModerationHistoryEntry,
  ReportDetail,
  ReportDetailCharacter,
  ReportedItem
} from "@@/models/Moderation"
import OverviewPage from "#layers/moderation/app/pages/admin/index.vue"
import ReportsPage from "#layers/moderation/app/pages/admin/reports/index.vue"
import ReportPage from "#layers/moderation/app/pages/admin/reports/[target]/[id].vue"
import { claims, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined

function reportedItem(overrides: Partial<ReportedItem> = {}): ReportedItem {
  return {
    target: "event",
    targetId: 9,
    title: "Cheap game keys",
    deleted: false,
    calendar: { id: 3, shortId: "vel", name: "Annales de Vel" },
    world: { id: 7, name: "Vel" },
    account: null,
    reportCount: 3,
    reasons: [{ reason: "spam", count: 3 }],
    status: "open",
    waitingSince: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    lastReportedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    ...overrides
  }
}

const ACCOUNT_ID = "00000000-0000-4000-8000-00000000a001"
const reportedAccount = (overrides: Partial<ReportedItem> = {}) =>
  reportedItem({
    target: "account",
    targetId: null,
    title: "velmaster",
    calendar: null,
    world: null,
    account: { id: ACCOUNT_ID, username: "vel@example.org" },
    reportCount: 1,
    reasons: [{ reason: "transphobia", count: 1 }],
    ...overrides
  })

const historyEntry = (id: number, action: ModerationHistoryEntry["action"]) => ({
  id,
  action,
  target: "event" as const,
  targetId: 9,
  note: null,
  banReasons: null,
  banExpiresAt: null,
  removedName: null,
  createdAt: new Date().toISOString(),
  actor: { username: "Morgane" },
  owner: null,
  world: null,
  calendar: null,
  event: { id: 9, title: "Win a free campaign" }
})

beforeEach(() => {
  user.value = { ...claims(OTHER_USER_ID), user_role: "moderator" }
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

describe("overview page", () => {
  it("shows the three oldest open reports and the four latest actions", async () => {
    registerEndpoint("/api/admin/reports", () => ({
      items: [
        reportedItem({ targetId: 1, title: "First" }),
        reportedItem({
          target: "world",
          targetId: 2,
          title: "Shattered Coast",
          calendar: null,
          world: null,
          reportCount: 2,
          reasons: [{ reason: "copyright", count: 2 }]
        }),
        reportedItem({ targetId: 3, title: "Third", reportCount: 1 }),
        reportedItem({ targetId: 4, title: "Fourth" })
      ],
      total: 4,
      page: 1,
      pageSize: 20,
      reportCount: 9
    }))
    registerEndpoint("/api/admin/history", () => ({
      items: [1, 2, 3, 4, 5].map((id) => historyEntry(id, "hide")),
      total: 5,
      page: 1,
      pageSize: 20
    }))
    mounted = await mountSuspended(OverviewPage, { route: "/admin", attachTo: document.body })
    await vi.waitFor(() => expect(allByTestId("overview-report")).toHaveLength(3))

    const reports = allByTestId("overview-report")
    expect(reports[0]!.getAttribute("href")).toBe("/admin/reports/event/1")
    expect(text(reports[0])).toContain("Event in Annales de Vel")
    expect(text(reports[0])).toContain("Reported 3 times, last 2 hours ago. Spam, 3 times")
    expect(text(reports[1])).toContain("World")
    expect(text(reports[1])).toContain("Reported twice")

    const actions = allByTestId("overview-action")
    expect(actions).toHaveLength(4)
    expect(text(actions[0]!.children[0])).toBe('Morgane hid the event "Win a free campaign".')
    expect(text(actions[0]!.children[1])).toMatch(/^Today at /)
  })

  it("links a reported account and a decision on one to its page", async () => {
    registerEndpoint("/api/admin/reports", () => ({
      items: [reportedAccount()],
      total: 1,
      page: 1,
      pageSize: 20,
      reportCount: 1
    }))
    registerEndpoint("/api/admin/history", () => ({
      items: [
        {
          ...historyEntry(2, "dismiss"),
          target: "account",
          targetId: null,
          event: null,
          owner: { id: ACCOUNT_ID, username: "vel@example.org", profile: { name: "velmaster" } }
        },
        historyEntry(1, "hide")
      ],
      total: 2,
      page: 1,
      pageSize: 20
    }))
    mounted = await mountSuspended(OverviewPage, { route: "/admin", attachTo: document.body })
    await vi.waitFor(() => expect(allByTestId("overview-report")).toHaveLength(1))

    const [report] = allByTestId("overview-report")
    expect(report!.getAttribute("href")).toBe(`/admin/accounts/${ACCOUNT_ID}`)
    expect(text(report)).toContain("velmasterAccount")
    const [decision, other] = allByTestId("overview-action")
    expect(text(decision)).toContain(
      'Morgane dismissed the reports on the account "velmaster". See the account'
    )
    expect(decision!.querySelector("a")!.getAttribute("href")).toBe(`/admin/accounts/${ACCOUNT_ID}`)
    expect(other!.querySelector("a")).toBeNull()
  })

  it("says when nothing is open and nothing was decided", async () => {
    registerEndpoint("/api/admin/reports", () => ({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      reportCount: 0
    }))
    registerEndpoint("/api/admin/history", () => ({ items: [], total: 0, page: 1, pageSize: 20 }))
    mounted = await mountSuspended(OverviewPage, { route: "/admin", attachTo: document.body })

    await vi.waitFor(() =>
      expect(text(byTestId("overview-reports"))).toContain("No report is open.")
    )
    expect(text(byTestId("overview-history"))).toContain("Nothing was decided yet.")
  })
})

describe("reports page", () => {
  it("lists the reported items of the status and filters in the address", async () => {
    const queries: Record<string, unknown>[] = []
    registerEndpoint("/api/admin/reports", (event) => {
      queries.push(getQuery(event))
      return {
        items: [
          reportedItem(),
          reportedItem({
            target: "calendar",
            targetId: 3,
            title: "Rites of the Fen",
            calendar: null,
            world: { id: 8, name: "Mirefolk" },
            reportCount: 1,
            reasons: [{ reason: "hateful", count: 1 }],
            status: "resolved"
          }),
          reportedItem({
            target: "character",
            targetId: 31,
            title: "Ysolde Marrow",
            calendar: null,
            world: { id: 8, name: "Mirefolk" }
          })
        ],
        total: 3,
        page: 1,
        pageSize: 20,
        reportCount: 4
      }
    })
    mounted = await mountSuspended(ReportsPage, {
      route: "/admin/reports?status=resolved&target=event,nope&reason=spam",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(allByTestId("reports-row")).toHaveLength(3))

    expect(queries.at(-1)).toMatchObject({ status: "resolved", target: "event", reason: "spam" })
    expect(byTestId("reports-status-resolved")!.getAttribute("aria-selected")).toBe("true")
    expect(text(byTestId("reports-summary"))).toBe("4 reports on 3 items")

    const [event, calendar, character] = allByTestId("reports-row")
    const link = event!.querySelector("a")!
    expect(link.getAttribute("href")).toBe("/admin/reports/event/9")
    expect(text(event)).toContain("In Annales de Vel, world Vel")
    expect(text(event)).toContain("Spam, 3 times")
    expect(text(event)).toContain("2 days ago")
    expect(text(event)).toContain("Open")
    expect(text(calendar)).toContain("Calendar of the world Mirefolk")
    expect(text(calendar)).toContain("Resolved")
    expect(character!.querySelector("a")!.getAttribute("href")).toBe("/admin/reports/character/31")
    expect(text(character)).toContain("Character of the world Mirefolk")

    const filters = allByTestId("reports-filter-type")
    expect(filters[0]!.hasAttribute("data-filtered")).toBe(true)
  })

  it("lists accounts with their e-mail address, and groups the reasons to filter by", async () => {
    registerEndpoint("/api/admin/reports", () => ({
      items: [
        reportedAccount(),
        reportedAccount({
          title: "river@example.org",
          account: { id: OTHER_USER_ID, username: "river@example.org" }
        })
      ],
      total: 2,
      page: 1,
      pageSize: 20,
      reportCount: 2
    }))
    mounted = await mountSuspended(ReportsPage, {
      route: "/admin/reports",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(allByTestId("reports-row")).toHaveLength(2))

    const [named, unnamed] = allByTestId("reports-row")
    expect(named!.querySelector("a")!.getAttribute("href")).toBe(`/admin/accounts/${ACCOUNT_ID}`)
    expect(text(named!.querySelector("th"))).toBe("velmastervel@example.org")
    expect(text(named)).toContain("Account")
    expect(text(unnamed!.querySelector("th"))).toBe("river@example.org")

    byTestId("reports-filter-reason")!.click()
    await vi.waitFor(() => expect(byTestId("column-filter-transphobia")).not.toBeNull())
    const group = byTestId("column-filter-transphobia")!.closest('[role="group"]')
    expect(text(group)).toMatch(/^Hate or discrimination/)
    expect(text(group)).not.toContain("Spam")
  })

  it("asks for another status from its tab", async () => {
    const queries: Record<string, unknown>[] = []
    registerEndpoint("/api/admin/reports", (event) => {
      queries.push(getQuery(event))
      return { items: [], total: 0, page: 1, pageSize: 20, reportCount: 0 }
    })
    mounted = await mountSuspended(ReportsPage, {
      route: "/admin/reports",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(queries.at(-1)).toMatchObject({ status: "open" }))
    expect(text(byTestId("reports-summary"))).toBe("no open report on no item")

    const all = byTestId("reports-status-all")!
    all.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
    await vi.waitFor(() => expect(queries.at(-1)).toMatchObject({ status: "all" }))
    expect(useRoute().query.status).toBe("all")
  })

  it("goes to the last page from past the end, and keeps the filters", async () => {
    registerEndpoint("/api/admin/reports", (event) => {
      const page = Number(getQuery(event).page)
      const items = page > 2 ? [] : [reportedItem()]
      return { items, total: 21, page, pageSize: 20, reportCount: 21 }
    })
    mounted = await mountSuspended(ReportsPage, {
      route: "/admin/reports?status=all&page=7",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(allByTestId("reports-row")).toHaveLength(1))
    expect(useRoute().query).toEqual({ status: "all", page: "2" })
  })
})

function eventDetail(overrides: Partial<ReportDetail> = {}): ReportDetail {
  const created = new Date(Date.now() - 2 * 86_400_000).toISOString()
  return {
    target: "event",
    targetId: 9,
    item: {
      id: 9,
      title: "Cheap game keys",
      description: "<p>Best prices</p>",
      location: "the docks of Vel",
      wiki: null,
      startDate: { day: 3, month: 1, year: 1452 },
      category: { id: 1, name: "Market", color: "amber" },
      updatedAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      moderation: null,
      calendar: {
        id: 3,
        shortId: "vel",
        name: "Annales de Vel",
        months: [
          { name: "Primo", position: 0 },
          { name: "Verlys", position: 1 }
        ],
        world: { id: 7, name: "Vel", gmId: ACCOUNT_ID, owner: { username: "velmaster" } }
      }
    },
    reports: [
      {
        id: 2,
        target: "event",
        targetId: 9,
        reason: "spam",
        details: "Same link elsewhere",
        status: "open",
        createdAt: new Date().toISOString(),
        snapshot: { title: "Cheap game keys" },
        resolvedAt: null,
        reporter: { username: "wren" }
      },
      {
        id: 1,
        target: "event",
        targetId: 9,
        reason: "spam",
        details: null,
        status: "open",
        createdAt: created,
        snapshot: {
          title: "Cheap game keys (old)",
          description: "<p>90% off</p>",
          location: "Docks",
          wiki: "keys.example/promo"
        },
        resolvedAt: null,
        reporter: null
      }
    ],
    history: [],
    ...overrides
  }
}

describe("report page", () => {
  it("shows the item, its first version, its reports and the review panel", async () => {
    registerEndpoint("/api/admin/reports/event/9", () => eventDetail())
    mounted = await mountSuspended(ReportPage, {
      route: "/admin/reports/event/9",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(byTestId("report-intro")).not.toBeNull())

    expect(text(byTestId("moderation-title"))).toBe("Cheap game keys")
    expect(text(byTestId("report-intro"))).toBe(
      "An event of the calendar Annales de Vel, in the world Vel, owned by velmaster. Reported twice, first 2 days ago."
    )
    expect(byTestId("report-intro")!.querySelector("a")!.getAttribute("href")).toBe(
      "/calendars/vel"
    )
    expect(byTestId("owner-link")!.getAttribute("href")).toBe(`/admin/accounts/${ACCOUNT_ID}`)

    expect(text(byTestId("reported-title"))).toBe("Cheap game keys (old)")
    expect(text(byTestId("reported-version"))).toContain("Docks")
    expect(text(byTestId("reported-version"))).toContain("Wiki link: keys.example/promo")
    expect(text(byTestId("reported-copied"))).toMatch(/The event has not changed since\.$/)

    const entries = allByTestId("report-entry")
    expect(entries).toHaveLength(2)
    expect(text(entries[0])).toContain("Same link elsewhere")
    expect(text(entries[0])).toMatch(/by wren, Today at/)
    expect(text(entries[1])).toContain("by a deleted account")

    expect(text(document.body)).toContain("Nothing was decided on this event yet.")
    expect(byTestId("review-hide")).not.toBeNull()
    expect(byTestId("review-dismiss")).not.toBeNull()
    expect(byTestId("review-calendar")!.getAttribute("href")).toBe("/admin/calendars/3")
  })

  it("shows the item as it is now in the other tab", async () => {
    registerEndpoint("/api/admin/reports/event/9", () => eventDetail())
    mounted = await mountSuspended(ReportPage, {
      route: "/admin/reports/event/9",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(byTestId("reported-now")).not.toBeNull())

    byTestId("reported-now")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
    await vi.waitFor(() => expect(text(byTestId("reported-title"))).toBe("Cheap game keys"))
    expect(text(byTestId("reported-category"))).toBe("Market")
    expect(text(byTestId("reported-version"))).toContain("3 Verlys 1452, the docks of Vel")
    expect(byTestId("reported-copied")).toBeNull()
  })

  it("asks for a note before hiding, and dismisses without one", async () => {
    const bodies: unknown[] = []
    registerEndpoint("/api/admin/reports/event/9", () => eventDetail())
    registerEndpoint("/api/admin/moderate", {
      method: "POST",
      handler: async (event) => {
        bodies.push(await readBody(event))
        return { id: 1, action: "dismiss", target: "event", targetId: 9, note: null }
      }
    })
    mounted = await mountSuspended(ReportPage, {
      route: "/admin/reports/event/9",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(byTestId("review-hide")).not.toBeNull())

    byTestId("review-hide")!.click()
    await flushPromises()
    expect(text(byTestId("review-note-error"))).toBe("Write a note. The owner reads it.")
    expect(bodies).toEqual([])

    byTestId("review-dismiss")!.click()
    await vi.waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toEqual({ target: "event", targetId: 9, action: "dismiss" })
  })

  it("offers to dismiss the reports on a deleted item", async () => {
    registerEndpoint("/api/admin/reports/event/9", () => eventDetail({ item: null }))
    mounted = await mountSuspended(ReportPage, {
      route: "/admin/reports/event/9",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(byTestId("review-panel")).not.toBeNull())

    expect(text(byTestId("moderation-title"))).toBe("Cheap game keys")
    expect(text(byTestId("review-panel"))).toContain(
      "The event no longer exists. Its owner deleted it."
    )
    expect(byTestId("review-hide")).toBeNull()
    expect(byTestId("review-dismiss")).not.toBeNull()
    expect(text(byTestId("reported-copied"))).toMatch(/Its owner deleted it\.$/)
  })
})

describe("report page of a character", () => {
  const character: ReportDetailCharacter = {
    id: 31,
    shortId: "ysolde",
    name: "Ysolde Marrow",
    pronouns: "en:she/her, fr:elle",
    description: "Harbour master <b>since</b> the flood",
    wiki: null,
    hidden: false,
    portraitPath: "31/portrait.webp",
    birth: { day: 4, month: 1, year: 1418 },
    death: { day: 1, month: -1, year: 1452 },
    sections: [{ id: 1, title: "Story", content: "<p>Born on a <strong>barge</strong>.</p>" }],
    relationships: [{ name: "sworn enemy", target: "The Pale Reeve" }],
    moderation: null,
    updatedAt: new Date().toISOString(),
    calendar: {
      id: 3,
      shortId: "vel",
      name: "Annales de Vel",
      months: [
        { name: "Primo", position: 0 },
        { name: "Verlys", position: 1 }
      ]
    },
    world: { id: 7, name: "Vel", gmId: ACCOUNT_ID, owner: { username: "velmaster" } }
  }
  const characterDetail = (overrides: Partial<ReportDetail> = {}): ReportDetail => ({
    target: "character",
    targetId: 31,
    item: character,
    reports: [
      {
        ...eventDetail().reports[1]!,
        target: "character",
        targetId: 31,
        snapshot: {
          name: "Ysolde",
          pronouns: "fr:buy keys",
          description: "Smuggler",
          wiki: null,
          sections: [
            { title: "Story", content: "<p>Buy keys</p>" },
            { title: "Empty", content: "" }
          ],
          relationships: [
            { name: "sells keys to", target: "Ilse" },
            { name: "supporter", target: "rebels" },
            { name: "nobody left", target: null }
          ]
        }
      }
    ],
    history: [],
    ...overrides
  })
  async function openCharacter(detail: ReportDetail) {
    clearNuxtData("moderation-report-character-31")
    registerEndpoint("/api/admin/reports/character/31", () => detail)
    mounted = await mountSuspended(ReportPage, {
      route: "/admin/reports/character/31",
      attachTo: document.body
    })
    await vi.waitFor(() => expect(byTestId("report-intro")).not.toBeNull())
  }
  const showNow = async () => {
    byTestId("reported-now")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
    await vi.waitFor(() => expect(text(byTestId("reported-title"))).toBe("Ysolde Marrow"))
  }

  it("shows the text that was reported, then the character as it is now", async () => {
    await openCharacter(characterDetail())
    expect(text(byTestId("report-intro"))).toBe(
      "A character of the world Vel, owned by velmaster. Reported once, first 2 days ago."
    )
    expect(text(byTestId("reported-title"))).toBe("Ysolde")
    expect(text(byTestId("reported-pronouns"))).toBe("Pronouns: fr:buy keys")
    expect(text(byTestId("reported-summary"))).toBe("Smuggler")
    expect(allByTestId("reported-section").map((section) => text(section))).toEqual([
      "StoryBuy keys",
      "Empty"
    ])
    expect(allByTestId("reported-relationship").map((line) => text(line))).toEqual([
      "Ilse: sells keys to",
      "rebels: supporter",
      "nobody left"
    ])
    expect(byTestId("character-portrait")).toBeNull()
    expect(text(byTestId("reported-portrait-note"))).toBe(
      'Reports do not keep the portrait. The one shown today is under "Now".'
    )
    expect(text(byTestId("reported-copied"))).toMatch(/The character changed since\.$/)
    expect(text(byTestId("review-hide"))).toBe("Hide the character")
    expect(byTestId("review-calendar")).toBeNull()

    await showNow()
    expect(text(byTestId("reported-pronouns"))).toBe("Pronouns: en:she/her, fr:elle")
    expect(text(byTestId("reported-summary"))).toBe("Harbour master <b>since</b> the flood")
    expect(text(byTestId("reported-dates"))).toBe("Born: 4 Verlys 1418Died: 1452")
    expect(byTestId("character-portrait")).not.toBeNull()
    expect(byTestId("reported-portrait-note")).toBeNull()
    expect(byTestId("reported-section")!.querySelector("strong")!.textContent).toBe("barge")
    expect(allByTestId("reported-relationship").map((line) => text(line))).toEqual([
      "The Pale Reeve: sworn enemy"
    ])
  })

  it("shows no relationships for a report made before they existed", async () => {
    const detail = characterDetail()
    delete detail.reports[0]!.snapshot.relationships
    await openCharacter(detail)
    expect(byTestId("reported-section")).not.toBeNull()
    expect(byTestId("reported-relationship")).toBeNull()
    expect(text(byTestId("reported-content"))).not.toContain("Relationships")
  })

  it("shows only the years when the calendar is private", async () => {
    await openCharacter(characterDetail({ item: { ...character, calendar: null } }))
    await showNow()
    expect(text(byTestId("reported-dates"))).toBe("Born: 1418Died: 1452")
  })

  it("shows a character nobody reported, which can still be hidden", async () => {
    await openCharacter(characterDetail({ reports: [] }))
    expect(text(byTestId("reported-title"))).toBe("Ysolde Marrow")
    expect(text(document.querySelector("#reported-content"))).toBe("The content")
    expect(byTestId("reported-first")).toBeNull()
    expect(text(document.body)).toContain("No report here.")
    expect(byTestId("review-hide")).not.toBeNull()
    expect(byTestId("review-dismiss")).toBeNull()
  })
})
