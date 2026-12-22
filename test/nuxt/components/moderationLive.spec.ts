import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, getQuery } from "h3"
import { defineComponent, h } from "vue"
import type { ModerationHistoryEntry } from "@@/models/Moderation"
import HistoryPage from "#layers/moderation/app/pages/admin/history.vue"
import ReportsPage from "#layers/moderation/app/pages/admin/reports/index.vue"
import { claims, OTHER_USER_ID } from "../fixtures"

const { user, realtime } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  const realtime = {
    tables: {} as Record<string, () => void>,
    status: (_status: string) => {},
    removed: 0
  }
  return { user: ref<Record<string, unknown> | null>(null), realtime }
})
mockNuxtImport("useSupabaseUser", () => () => user)
mockNuxtImport("useSupabaseClient", () => () => ({
  channel: () => {
    const channel = {
      on: (_type: string, { table }: { table: string }, callback: () => void) => {
        realtime.tables[table] = callback
        return channel
      },
      subscribe: (callback: (status: string) => void) => {
        realtime.status = callback
        return channel
      }
    }
    return channel
  },
  removeChannel: () => realtime.removed++
}))

let mounted: { unmount: () => void } | undefined
let requests = 0

const allByTestId = (id: string) => [...document.body.querySelectorAll(`[data-testid="${id}"]`)]
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function mountLive(page: ReturnType<typeof defineComponent> | object, route: string) {
  const Live = defineComponent({
    setup() {
      useModerationLive()
      return () => h(page as ReturnType<typeof defineComponent>)
    }
  })
  mounted = await mountSuspended(Live, { route, attachTo: document.body })
}

const report = (id: number) => ({
  target: "event",
  targetId: id,
  title: `Event ${id}`,
  deleted: false,
  calendar: null,
  world: null,
  account: null,
  reportCount: 1,
  reasons: [{ reason: "spam", count: 1 }],
  status: "open",
  waitingSince: new Date().toISOString(),
  lastReportedAt: new Date().toISOString()
})

const action = (id: number): ModerationHistoryEntry => ({
  id,
  action: "hide",
  target: "event",
  targetId: id,
  note: null,
  banReasons: null,
  banExpiresAt: null,
  removedName: null,
  createdAt: new Date(Date.UTC(2026, 0, 1, 10, id)).toISOString(),
  actor: { username: "Morgane" },
  owner: null,
  world: null,
  calendar: null,
  event: { id, title: `Event ${id}` }
})

beforeEach(() => {
  user.value = { ...claims(OTHER_USER_ID), user_role: "moderator" }
  requests = 0
  realtime.removed = 0
  registerEndpoint("/api/admin/summary", () => ({
    openReports: 1,
    openReportItems: 1,
    waitingForReview: 0,
    reviewRequests: 0,
    hidden: 0
  }))
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("live reports", () => {
  let reports: ReturnType<typeof report>[] = []
  let failing = false

  beforeEach(async () => {
    reports = [report(1)]
    failing = false
    registerEndpoint("/api/admin/reports", () => {
      requests++
      if (failing) throw createError({ statusCode: 500 })
      return {
        items: reports,
        total: reports.length,
        page: 1,
        pageSize: 20,
        reportCount: reports.length
      }
    })
    await mountLive(ReportsPage, "/admin/reports")
    await vi.waitFor(() => expect(allByTestId("reports-row")).toHaveLength(1))
  })

  it("shows a new report, with one request for several changes", async () => {
    expect(Object.keys(realtime.tables).sort()).toEqual([
      "calendars",
      "content_reports",
      "moderation_actions",
      "worlds"
    ])
    const before = requests
    reports.push(report(2))
    realtime.tables.content_reports!()
    realtime.tables.content_reports!()
    realtime.tables.calendars!()

    await vi.waitFor(() => expect(allByTestId("reports-row")).toHaveLength(2), { timeout: 3000 })
    expect(requests - before).toBe(1)
  })

  it("catches up once connected again", async () => {
    reports.push(report(2))
    realtime.status("CHANNEL_ERROR")
    realtime.status("SUBSCRIBED")

    await vi.waitFor(() => expect(allByTestId("reports-row")).toHaveLength(2), { timeout: 3000 })
  })

  it("keeps the list when a reload fails", async () => {
    const before = requests
    failing = true
    realtime.tables.content_reports!()

    await vi.waitFor(() => expect(requests).toBeGreaterThan(before), { timeout: 3000 })
    await wait(100)
    expect(allByTestId("reports-row")).toHaveLength(1)
  })

  it("stops with the dashboard", async () => {
    const before = requests
    realtime.tables.content_reports!()
    mounted!.unmount()
    mounted = undefined
    await wait(800)

    expect(realtime.removed).toBe(1)
    expect(requests).toBe(before)
  })
})

describe("live history", () => {
  let actions: ModerationHistoryEntry[] = []
  const shown = () =>
    allByTestId("history-entry").map((entry) => Number(entry.textContent!.match(/Event (\d+)/)![1]))

  beforeEach(async () => {
    actions = [4, 3, 2, 1].map(action)
    registerEndpoint("/api/admin/history", (event) => {
      const page = Number(getQuery(event).page ?? 1)
      return {
        items: actions.slice((page - 1) * 2, page * 2),
        total: actions.length,
        page,
        pageSize: 2
      }
    })
    await mountLive(HistoryPage, "/admin/history")
    await vi.waitFor(() => expect(shown()).toEqual([4, 3]))
  })

  const showOlder = () => (allByTestId("history-older")[0] as HTMLElement).click()

  it("adds a new action without losing the ones already shown", async () => {
    actions.unshift(action(5))
    realtime.tables.moderation_actions!()
    await vi.waitFor(() => expect(shown()).toEqual([5, 4, 3]), { timeout: 3000 })

    showOlder()
    await vi.waitFor(() => expect(shown()).toEqual([5, 4, 3, 2]))
    showOlder()
    await vi.waitFor(() => expect(shown()).toEqual([5, 4, 3, 2, 1]))
    expect(allByTestId("history-older")).toHaveLength(0)
  })

  it("starts over when more actions were missed than a page holds", async () => {
    actions.unshift(action(7), action(6), action(5))
    realtime.tables.moderation_actions!()
    await vi.waitFor(() => expect(shown()).toEqual([7, 6]), { timeout: 3000 })

    showOlder()
    await vi.waitFor(() => expect(shown()).toEqual([7, 6, 5, 4]))
  })
})
