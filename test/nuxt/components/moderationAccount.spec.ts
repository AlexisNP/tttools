import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody, type EventHandler } from "h3"
import type { AccountDetail, ReportOnItem } from "@@/models/Moderation"
import AccountPage from "#layers/moderation/app/pages/admin/accounts/[id].vue"
import { useToast } from "~/components/ui/toast"
import { claims, OTHER_USER_ID } from "../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const ACCOUNT_ID = "00000000-0000-4000-8000-00000000a001"
const PATH = `/admin/accounts/${ACCOUNT_ID}`

const byTestId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.body.querySelector<T>(`[data-testid="${id}"]`)
const allByTestId = (id: string) => [...document.body.querySelectorAll(`[data-testid="${id}"]`)]
function text(element: Element | null | undefined): string {
  if (!element) return ""
  const parts: string[] = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) parts.push(walker.currentNode.textContent ?? "")
  return parts.join(" ").replace(/\s+/g, " ").trim()
}
const toasts = () =>
  useToast().toasts.value.map(({ title, description }) => [title, description].filter(Boolean))

const report = (overrides: Partial<ReportOnItem> = {}): ReportOnItem => ({
  id: 1,
  target: "account",
  targetId: null,
  reason: "transphobia",
  details: "Every calendar insults trans people.",
  status: "open",
  createdAt: new Date().toISOString(),
  snapshot: { name: "velmaster" },
  resolvedAt: null,
  reporter: { username: "wren" },
  ...overrides
})

const empty = (): AccountDetail => ({
  account: {
    id: ACCOUNT_ID,
    username: "vel@example.org",
    name: null,
    ban: null,
    isStaff: false
  },
  worlds: [],
  reports: [],
  reportedItems: [],
  history: []
})

const full = (): AccountDetail => ({
  account: {
    id: ACCOUNT_ID,
    username: "vel@example.org",
    name: "velmaster",
    ban: null,
    isStaff: false
  },
  worlds: [
    {
      id: 7,
      name: "Vel",
      state: "published",
      moderation: null,
      calendars: [
        { id: 3, shortId: "vel", name: "Annales de Vel", state: "published", moderation: null },
        {
          id: 4,
          shortId: "tides",
          name: "Tides of Vel",
          state: "published",
          moderation: { hiddenAt: "2026-12-20T10:00:00Z" }
        }
      ]
    }
  ],
  reports: [report()],
  reportedItems: [
    {
      target: "event",
      targetId: 9,
      title: "Cheap game keys",
      deleted: false,
      calendar: { id: 3, shortId: "vel", name: "Annales de Vel" },
      world: { id: 7, name: "Vel" },
      account: null,
      reportCount: 3,
      reasons: [{ reason: "spam", count: 3 }],
      status: "resolved",
      waitingSince: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      lastReportedAt: new Date(Date.now() - 2 * 3_600_000).toISOString()
    }
  ],
  history: [
    {
      id: 5,
      action: "remove_name",
      target: "account",
      targetId: null,
      note: "Crude <b>name</b>",
      banReasons: null,
      banExpiresAt: null,
      createdAt: new Date().toISOString(),
      actor: { username: "Morgane" },
      owner: { id: ACCOUNT_ID, username: "vel@example.org", profile: { name: "velmaster" } },
      world: null,
      calendar: null,
      event: null
    },
    {
      id: 4,
      action: "hide",
      target: "calendar",
      targetId: 4,
      note: "<p>Remove the <b>link</b>.</p>",
      banReasons: null,
      banExpiresAt: null,
      createdAt: new Date().toISOString(),
      actor: { username: "Morgane" },
      owner: { id: ACCOUNT_ID, username: "vel@example.org" },
      world: { id: 7, name: "Vel" },
      calendar: { id: 4, shortId: "tides", name: "Tides of Vel" },
      event: null
    }
  ]
})

let mounted: { unmount: () => void } | undefined
let detail: AccountDetail
let moderate: EventHandler
let bodies: unknown[]

async function openPage() {
  mounted = await mountSuspended(AccountPage, { route: PATH, attachTo: document.body })
  await vi.waitFor(() => expect(byTestId("account-panel")).not.toBeNull())
}

beforeEach(() => {
  user.value = { ...claims(OTHER_USER_ID), user_role: "moderator" }
  clearNuxtData(`moderation-account-${ACCOUNT_ID}`)
  useToast().toasts.value.forEach(({ id }) => useToast().dismiss(id))
  detail = full()
  bodies = []
  moderate = () => ({})
  registerEndpoint("/api/admin/summary", () => ({}))
  registerEndpoint(`/api/admin/accounts/${ACCOUNT_ID}`, () => detail)
  registerEndpoint("/api/admin/accounts/moderate", {
    method: "POST",
    handler: async (event) => {
      bodies.push(await readBody(event))
      return moderate(event)
    }
  })
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("account page of the dashboard", () => {
  it("shows who it is, the reports, the public content and the history", async () => {
    await openPage()

    expect(text(byTestId("moderation-title"))).toBe("velmaster")
    expect(text(byTestId("account-intro"))).toBe("vel@example.org See the profile")
    expect(byTestId("account-profile")!.getAttribute("href")).toBe(`/users/${ACCOUNT_ID}`)

    expect(text(document.body)).toContain("Reports on this account, 1")
    expect(text(byTestId("report-entry"))).toMatch(
      /^Transphobia Every calendar insults trans people\. by wren, Today at/
    )

    const [tale, tides] = allByTestId("account-calendar")
    expect(tale!.getAttribute("href")).toBe("/admin/calendars/3")
    expect(text(tale!.parentElement)).toBe("Annales de Vel")
    expect(text(tides!.parentElement)).toBe("Tides of Vel Hidden")
    expect(text(document.body)).toContain("Private worlds and calendars are not listed here.")

    const item = byTestId("account-reported-item")!
    expect(item.querySelector("a")!.getAttribute("href")).toBe("/admin/reports/event/9")
    expect(text(item)).toBe(
      "Cheap game keys Resolved Event in Annales de Vel. Spam, 3 times Reported 3 times, last 2 hours ago."
    )

    const history = byTestId("account-history")!
    expect(text(history)).toContain("Morgane hid the calendar “Tides of Vel”.")
    expect(text(byTestId("removed-name"))).toBe("The name was “Crude <b>name</b>”.")
    expect(byTestId("removed-name")!.querySelector("b")).toBeNull()
    expect(history.querySelector("b")!.textContent).toBe("link")
  })

  it("goes by the e-mail address without a name, and has nothing to decide", async () => {
    detail = empty()
    await openPage()

    expect(text(byTestId("moderation-title"))).toBe("vel@example.org")
    expect(byTestId("account-intro")).toBeNull()
    expect(text(byTestId("account-panel"))).toBe("Review There is nothing to decide.")
    expect(text(document.body)).toContain("Nothing was decided on this account or its content yet.")
  })

  it("links to the profile of an unnamed account with a public world", async () => {
    detail = { ...empty(), worlds: full().worlds }
    await openPage()
    expect(text(byTestId("account-intro"))).toBe("See the profile")

    mounted!.unmount()
    document.body.innerHTML = ""
    clearNuxtData(`moderation-account-${ACCOUNT_ID}`)
    detail.worlds[0]!.moderation = { hiddenAt: "2026-12-20T10:00:00Z" }
    await openPage()
    expect(byTestId("account-intro")).toBeNull()
    expect(text(byTestId("account-world"))).toMatch(/^Vel Hidden/)
  })

  it("dismisses the reports, then removes the name", async () => {
    await openPage()
    expect(text(byTestId("account-panel"))).toContain(
      "The reports on the account close as resolved."
    )

    moderate = () => {
      detail = { ...detail, reports: [report({ status: "dismissed" })] }
      return {}
    }
    byTestId("account-dismiss")!.click()
    await vi.waitFor(() => expect(byTestId("account-dismiss")).toBeNull())
    expect(toasts()).toContainEqual(["Reports dismissed."])
    expect(text(byTestId("report-entry"))).toContain("Dismissed")
    expect(text(byTestId("account-panel"))).not.toContain("close as resolved")

    moderate = () => {
      detail = { ...detail, account: { ...detail.account, name: null } }
      return {}
    }
    byTestId("account-remove-name")!.click()
    await vi.waitFor(() => expect(byTestId("account-remove-name")).toBeNull())
    expect(toasts()).toContainEqual(["Public name removed."])
    expect(text(byTestId("moderation-title"))).toBe("vel@example.org")
    expect(text(byTestId("account-panel"))).toContain("There is nothing to decide.")
    expect(bodies).toEqual([
      { accountId: ACCOUNT_ID, action: "dismiss" },
      { accountId: ACCOUNT_ID, action: "remove_name" }
    ])
  })

  it("leaves the decision about one's own account to another moderator", async () => {
    user.value = { ...claims(ACCOUNT_ID), user_role: "moderator" }
    await openPage()

    expect(text(byTestId("account-panel"))).toContain(
      "This is your account. Another moderator has to decide about it."
    )
    expect(byTestId("account-panel")!.querySelector("button")).toBeNull()
  })

  it.each([
    ["account-dismiss", "no_open_report", "No report is open on this account any more."],
    ["account-remove-name", "no_public_name", "This account no longer has a public name."]
  ])("explains why %s was refused", async (button, code, reason) => {
    moderate = () => {
      throw createError({
        statusCode: 401,
        data: { errors: [{ path: ["accountId"], code, message: code }] }
      })
    }
    await openPage()
    byTestId(button)!.click()
    await vi.waitFor(() => expect(toasts()).toContainEqual(["The decision was not saved", reason]))
    expect(byTestId<HTMLButtonElement>(button)!.disabled).toBe(false)
  })
})
