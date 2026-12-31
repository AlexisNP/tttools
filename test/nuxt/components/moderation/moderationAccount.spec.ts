import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, getQuery, readBody, type EventHandler } from "h3"
import { flushPromises } from "@vue/test-utils"
import type {
  AccountBan,
  AccountDetail,
  ModeratedAccount,
  ReportOnItem
} from "@@/models/Moderation"
import AccountsPage from "#layers/moderation/app/pages/admin/accounts/index.vue"
import AccountPage from "#layers/moderation/app/pages/admin/accounts/[id].vue"
import { useToast } from "~/components/ui/toast"
import { claims, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const ACCOUNT_ID = "00000000-0000-4000-8000-00000000a001"
const PATH = `/admin/accounts/${ACCOUNT_ID}`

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
    profile: { name: null },
    ban: null,
    isStaff: false,
    hasProfile: false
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
    profile: { name: "velmaster" },
    ban: null,
    isStaff: false,
    hasProfile: true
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
      ],
      characters: [
        {
          id: 31,
          shortId: "ysolde",
          name: "Ysolde Marrow",
          hidden: false,
          moderation: { hiddenAt: "2026-12-20T10:00:00Z" }
        },
        { id: 32, shortId: "hask", name: "Hask", hidden: true, moderation: null }
      ],
      characterNb: 2,
      maps: [{ id: 8, shortId: "crew", name: "Crew and rivals" }]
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
      note: null,
      banReasons: null,
      banExpiresAt: null,
      removedName: "Crude <b>name</b>",
      createdAt: new Date().toISOString(),
      actor: { username: "Morgane" },
      owner: { id: ACCOUNT_ID, username: "vel@example.org", profile: { name: "velmaster" } },
      world: null,
      calendar: null,
      event: null,
      character: null
    },
    {
      id: 4,
      action: "hide",
      target: "calendar",
      targetId: 4,
      note: "<p>Remove the <b>link</b>.</p>",
      banReasons: null,
      banExpiresAt: null,
      removedName: null,
      createdAt: new Date().toISOString(),
      actor: { username: "Morgane" },
      owner: { id: ACCOUNT_ID, username: "vel@example.org" },
      world: { id: 7, name: "Vel" },
      calendar: { id: 4, shortId: "tides", name: "Tides of Vel" },
      event: null,
      character: null
    }
  ]
})

let mounted: { unmount: () => void } | undefined
let detail: AccountDetail
let moderate: EventHandler
let bodies: unknown[]
let ban: EventHandler
let unban: EventHandler
let bans: unknown[]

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
  bans = []
  moderate = ban = unban = () => ({})
  registerEndpoint("/api/admin/summary", () => ({}))
  registerEndpoint(`/api/admin/accounts/${ACCOUNT_ID}`, () => detail)
  registerEndpoint("/api/admin/accounts/moderate", {
    method: "POST",
    handler: async (event) => {
      bodies.push(await readBody(event))
      return moderate(event)
    }
  })
  for (const [path, handler] of [
    ["ban", (event) => ban(event)],
    ["unban", (event) => unban(event)]
  ] as [string, EventHandler][]) {
    registerEndpoint(`/api/admin/accounts/${path}`, {
      method: "POST",
      handler: async (event) => {
        bans.push([path, await readBody(event)])
        return handler(event)
      }
    })
  }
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
    expect(text(byTestId("account-intro"))).toBe("vel@example.org. Not banned. See the profile")
    expect(byTestId("account-profile")!.getAttribute("href")).toBe(`/users/${ACCOUNT_ID}`)

    expect(text(document.body)).toContain("Reports on this account, 1")
    expect(text(byTestId("report-entry"))).toMatch(
      /^Transphobia Every calendar insults trans people\. by wren, Today at/
    )

    const [tale, tides] = allByTestId("account-calendar")
    expect(tale!.getAttribute("href")).toBe("/admin/calendars/3")
    expect(text(tale!.parentElement)).toBe("Annales de Vel")
    expect(text(tides!.parentElement)).toBe("Tides of Vel Hidden")
    const [ysolde, hask] = allByTestId("account-character")
    expect(ysolde!.getAttribute("href")).toBe("/admin/reports/character/31")
    expect(text(ysolde!.parentElement)).toBe("Ysolde Marrow Hidden")
    expect(text(hask!.parentElement)).toBe("Hask Private")
    expect(byTestId("account-map")!.querySelector("a")!.getAttribute("href")).toBe("/maps/crew")
    expect(text(byTestId("account-world"))).toContain("Characters")
    expect(text(document.body)).toContain(
      "Private worlds, calendars and characters are not listed here, unless they were reported. Private maps are never listed."
    )

    const item = byTestId("account-reported-item")!
    expect(item.querySelector("a")!.getAttribute("href")).toBe("/admin/reports/event/9")
    expect(text(item)).toBe(
      "Cheap game keys Resolved Event in Annales de Vel. Spam, 3 times Reported 3 times, last 2 hours ago."
    )

    const history = byTestId("account-history")!
    expect(text(history)).toContain('Morgane hid the calendar "Tides of Vel".')
    expect(text(byTestId("removed-name"))).toBe('The name was "Crude <b>name</b>".')
    expect(byTestId("removed-name")!.querySelector("b")).toBeNull()
    expect(history.querySelector("b")!.textContent).toBe("link")
  })

  it("names the maps without a link when nobody can open them", async () => {
    detail.worlds[0]!.moderation = { hiddenAt: "2026-12-20T10:00:00Z" }
    await openPage()
    expect(text(byTestId("account-map"))).toBe("Crew and rivals")
    expect(byTestId("account-map")!.querySelector("a")).toBeNull()
  })

  it("says how many characters of a world are not listed", async () => {
    detail.worlds[0]!.characterNb = 63
    await openPage()
    expect(text(byTestId("account-world"))).toContain("Characters, 2 of 63")
  })

  it("goes by the e-mail address without a name, and can only be banned", async () => {
    detail = empty()
    await openPage()

    expect(text(byTestId("moderation-title"))).toBe("vel@example.org")
    expect(text(byTestId("account-intro"))).toBe("Not banned.")
    expect(byTestId("ban-form")).not.toBeNull()
    expect(byTestId("account-less")).toBeNull()
    expect(text(document.body)).toContain("Nothing was decided on this account or its content yet.")
  })

  it("links to the profile only when there is one", async () => {
    detail.account.hasProfile = false
    await openPage()
    expect(text(byTestId("account-intro"))).toBe("vel@example.org. Not banned.")
    expect(byTestId("account-profile")).toBeNull()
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
      detail = { ...detail, account: { ...detail.account, profile: { name: null } } }
      return {}
    }
    byTestId("account-remove-name")!.click()
    await vi.waitFor(() => expect(byTestId("account-remove-name")).toBeNull())
    expect(toasts()).toContainEqual(["Public name removed."])
    expect(text(byTestId("moderation-title"))).toBe("vel@example.org")
    expect(byTestId("account-less")).toBeNull()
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

const BAN: AccountBan = {
  reasons: ["harassment", "personal_data"],
  note: "<p>Your world names a <strong>real</strong> person.</p>",
  createdAt: "2026-12-22T12:00:00Z",
  expiresAt: "2027-01-21T12:00:00Z"
}
const asAdmin = () => {
  user.value = { ...claims(OTHER_USER_ID), user_role: "admin" }
}
const withAccount = (overrides: Partial<AccountDetail["account"]>) => {
  detail = { ...detail, account: { ...detail.account, ...overrides } }
}
const click = async (id: string) => {
  byTestId(id)!.click()
  await flushPromises()
}
const isOn = (reason: string) => byTestId(`ban-reason-${reason}`)!.getAttribute("aria-pressed")
const panel = () => byTestId("account-panel")
const heading = () => text(panel()!.querySelector("h2"))
const refuse = (statusCode: number, code: string) => () => {
  throw createError({
    statusCode,
    data: { errors: [{ path: ["accountId"], code, message: code }] }
  })
}

describe("ban form", () => {
  it("offers the reasons in their groups and no definitive ban to a moderator", async () => {
    await openPage()

    expect(heading()).toBe("Ban")
    expect(allByTestId("ban-reasons")[0]!.querySelectorAll("button")).toHaveLength(17)
    expect(byTestId("ban-reason-other")).toBeNull()
    expect(panel()!.querySelectorAll('[aria-pressed="true"]')).toHaveLength(0)
    expect(panel()!.querySelectorAll('[role="radio"]')).toHaveLength(4)
    expect(panel()!.querySelector('[role="radio"][aria-checked="true"]')).toBeNull()
    expect(text(byTestId("account-less"))).toMatch(/^Less than a ban Dismiss the reports/)
    expect(text(panel())).toContain("Reports on their content stay open.")
    expect(byTestId("account-ban")).toBeNull()
    expect(byTestId("account-unban")).toBeNull()
  })

  it("asks for a reason, a duration and a note", async () => {
    await openPage()
    await click("ban-send")

    expect(text(byTestId("ban-reasons-error"))).toBe("Error: Choose a reason.")
    expect(text(byTestId("ban-duration-error"))).toBe("Error: Choose a duration.")
    expect(text(byTestId("ban-note-error"))).toBe(
      "Error: Write a note. They read it on their account page."
    )
    expect(document.activeElement).toBe(byTestId("ban-reason-insults"))

    await click("ban-reason-spam")
    expect(byTestId("ban-reasons-error")).toBeNull()
    expect(byTestId("ban-note-error")).toBeNull()
    await click("ban-reason-insults")
    expect(byTestId("ban-note-error")).not.toBeNull()
    await click("ban-duration-7")
    expect(byTestId("ban-duration-error")).toBeNull()
    expect(bans).toEqual([])
  })

  it("bans for a time at once, and then shows the ban", async () => {
    await openPage()
    await click("ban-reason-insults")
    await click("ban-reason-spam")
    await click("ban-reason-insults")
    await click("ban-duration-7")

    ban = () => {
      withAccount({
        hasProfile: false,
        ban: {
          reasons: ["spam"],
          note: null,
          createdAt: "2026-12-22T12:00:00Z",
          expiresAt: "2026-12-29T12:00:00Z"
        }
      })
      return {}
    }
    await click("ban-send")
    await vi.waitFor(() => expect(byTestId("account-unban")).not.toBeNull())

    expect(byTestId("ban-confirm-dialog")).toBeNull()
    expect(bans).toEqual([["ban", { accountId: ACCOUNT_ID, reasons: ["spam"], days: 7 }]])
    expect(toasts()).toContainEqual(["Banned."])
    expect(heading()).toBe("Banned")
    expect(text(byTestId("account-ban"))).toBe(
      "Why Spam Until December 29, 2026 Since December 22, 2026"
    )
    expect(text(byTestId("account-intro"))).toBe(
      "vel@example.org. Banned until December 29, 2026. Everything below is hidden from everyone but its owner."
    )
    expect(byTestId("account-profile")).toBeNull()
  })

  it("comes filled in for a banned account, and changes the ban", async () => {
    withAccount({ ban: BAN })
    await openPage()

    expect(isOn("harassment")).toBe("true")
    expect(isOn("personal_data")).toBe("true")
    expect(isOn("spam")).toBe("false")
    expect(byTestId("ban-duration-30")!.getAttribute("aria-checked")).toBe("true")
    expect(byTestId("ban-note")!.querySelector("strong")!.textContent).toBe("real")
    expect(text(byTestId("ban-duration"))).toContain("Counted from now if you change it.")
    expect(text(byTestId("account-ban"))).not.toContain("Note")
    expect(text(panel())).not.toContain("Hides all their content")

    await click("ban-reason-harassment")
    await click("ban-duration-90")
    expect(text(byTestId("ban-send"))).toBe("Change the ban")
    await click("ban-send")
    await vi.waitFor(() => expect(toasts()).toContainEqual(["Ban changed."]))
    expect(bans).toEqual([
      ["ban", { accountId: ACCOUNT_ID, reasons: ["personal_data"], days: 90, note: BAN.note }]
    ])
  })

  it("lifts the ban and empties the form", async () => {
    withAccount({ ban: BAN })
    await openPage()
    unban = () => {
      withAccount({ ban: null })
      return {}
    }
    await click("account-unban")
    await vi.waitFor(() => expect(byTestId("account-ban")).toBeNull())

    expect(bans).toEqual([["unban", { accountId: ACCOUNT_ID }]])
    expect(toasts()).toContainEqual(["Ban lifted."])
    expect(isOn("harassment")).toBe("false")
    expect(byTestId("ban-note")!.querySelector("strong")).toBeNull()
    expect(text(byTestId("ban-send"))).toBe("Ban")
  })

  it("keeps what was chosen when another decision reloads the page", async () => {
    await openPage()
    await click("ban-reason-threats")
    withAccount({ ban: BAN })
    await refreshNuxtData(`moderation-account-${ACCOUNT_ID}`)
    await vi.waitFor(() => expect(byTestId("account-ban")).not.toBeNull())

    expect(isOn("threats")).toBe("true")
    expect(isOn("harassment")).toBe("false")
  })

  it.each([
    ["not banned", null],
    ["banned for a time", BAN]
  ])("asks an admin to confirm a definitive ban of an account %s", async (_, current) => {
    asAdmin()
    withAccount({ ban: current })
    await openPage()
    if (!current) await click("ban-reason-spam")
    await click("ban-duration-definitive")
    await click("ban-send")
    await vi.waitFor(() => expect(byTestId("ban-confirm-dialog")).not.toBeNull())

    const dialog = byTestId("ban-confirm-dialog")!
    expect(text(dialog)).toContain("Ban velmaster for good?")
    expect(text(dialog)).toContain(current ? "Harassment Personal data" : "Spam")
    expect(dialog.querySelector("strong")?.textContent).toBe(current ? "real" : undefined)
    expect(bans).toEqual([])

    await click("ban-confirm-back")
    await vi.waitFor(() => expect(byTestId("ban-confirm-dialog")).toBeNull())
    expect(byTestId("ban-duration-definitive")!.getAttribute("aria-checked")).toBe("true")

    await click("ban-send")
    await vi.waitFor(() => expect(byTestId("ban-confirm")).not.toBeNull())
    await click("ban-confirm")
    await vi.waitFor(() => expect(byTestId("ban-confirm-dialog")).toBeNull())
    expect(bans).toHaveLength(1)
    expect(bans[0]).toMatchObject(["ban", { days: null }])
  })

  it("lets an admin change a definitive ban without confirming again", async () => {
    asAdmin()
    withAccount({ ban: { ...BAN, expiresAt: null } })
    await openPage()
    expect(text(byTestId("account-ban"))).toContain("Until Definitive")
    expect(text(byTestId("account-intro"))).toContain("Banned for good.")

    await click("ban-reason-threats")
    await click("ban-send")
    await vi.waitFor(() => expect(toasts()).toContainEqual(["Ban changed."]))
    expect(byTestId("ban-confirm-dialog")).toBeNull()
    expect(bans).toMatchObject([["ban", { days: null }]])
  })

  it("leaves a definitive ban to admins, but not the other decisions", async () => {
    withAccount({ ban: { ...BAN, expiresAt: null } })
    await openPage()

    expect(text(byTestId("account-adminsOnly"))).toBe(
      "Only an admin can change or lift a definitive ban."
    )
    expect(byTestId("account-ban")!.querySelector("strong")!.textContent).toBe("real")
    expect(byTestId("ban-form")).toBeNull()
    expect(byTestId("account-unban")).toBeNull()
    expect(text(byTestId("account-less"))).toMatch(/^Dismiss the reports/)
    expect(byTestId("account-remove-name")).not.toBeNull()
  })

  it("does not ban moderators, whose reports can still be closed", async () => {
    asAdmin()
    withAccount({ isStaff: true })
    await openPage()

    expect(text(byTestId("account-staff"))).toBe(
      "Moderators cannot be banned. Remove their role first."
    )
    expect(byTestId("ban-form")).toBeNull()
    expect(text(byTestId("account-less"))).toMatch(/^Dismiss the reports/)
  })

  it("lifts the ban of someone who was given a role", async () => {
    withAccount({ isStaff: true, ban: BAN })
    await openPage()
    expect(text(byTestId("account-staffBanned"))).toBe(
      "This account was given a role during its ban. Lift the ban to let it post again."
    )
    expect(byTestId("ban-form")).toBeNull()

    await click("account-unban")
    await vi.waitFor(() => expect(toasts()).toContainEqual(["Ban lifted."]))
    expect(bans).toEqual([["unban", { accountId: ACCOUNT_ID }]])
  })

  it("leaves the definitive ban of someone who was given a role to admins", async () => {
    withAccount({ isStaff: true, ban: { ...BAN, expiresAt: null } })
    await openPage()
    expect(byTestId("account-adminsOnly")).not.toBeNull()
    expect(byTestId("account-unban")).toBeNull()
  })

  it("does not lift one's own ban", async () => {
    user.value = { ...claims(ACCOUNT_ID), user_role: "admin" }
    withAccount({ isStaff: true, ban: BAN })
    await openPage()
    expect(byTestId("account-own")).not.toBeNull()
    expect(byTestId("account-unban")).toBeNull()
  })

  it.each([
    [403, "admins_only", "Only an admin can ban for good, or change or lift a definitive ban."],
    [401, "staff_account", "Moderators cannot be banned. Remove their role first."],
    [401, "duration_not_allowed", "A temporary ban lasts 1 to 90 days."],
    [500, "admins_only", "Something went wrong. Try again in a moment."]
  ])("explains a refusal (%s, %s) and keeps the form", async (status, code, reason) => {
    ban = refuse(status, code)
    await openPage()
    await click("ban-reason-spam")
    await click("ban-duration-1")
    await click("ban-send")
    await vi.waitFor(() => expect(toasts()).toContainEqual(["The decision was not saved", reason]))
    expect(isOn("spam")).toBe("true")
    expect(byTestId<HTMLButtonElement>("ban-send")!.disabled).toBe(false)
  })

  it("puts a refused field's reason under it until the form changes", async () => {
    ban = refuse(401, "reason_required")
    await openPage()
    await click("ban-reason-spam")
    await click("ban-duration-1")
    await click("ban-send")
    await vi.waitFor(() => expect(byTestId("ban-reasons-error")).not.toBeNull())
    await click("ban-reason-insults")
    expect(byTestId("ban-reasons-error")).toBeNull()
  })

  it("says when a ban to lift had ended", async () => {
    withAccount({ ban: BAN })
    unban = refuse(401, "not_banned")
    await openPage()
    await click("account-unban")
    await vi.waitFor(() =>
      expect(toasts()).toContainEqual([
        "The decision was not saved",
        "This account is not banned any more."
      ])
    )
  })
})

describe("accounts page of the dashboard", () => {
  const banned: ModeratedAccount = {
    id: ACCOUNT_ID,
    username: "ashgrove@example.org",
    profile: { name: "ashgrove" },
    ban: BAN
  }
  const free: ModeratedAccount = {
    id: OTHER_USER_ID,
    username: "marsh.ash@example.org",
    profile: { name: null },
    ban: null
  }
  let queries: Record<string, unknown>[]
  let answer: (query: Record<string, unknown>) => ModeratedAccount[]
  let total: number | undefined

  const lastQuery = () => queries.at(-1)

  async function openList(query = "") {
    queries = []
    registerEndpoint("/api/admin/accounts", (event) => {
      const asked = getQuery(event)
      queries.push(asked)
      const items = answer(asked)
      return { items, total: total ?? items.length, page: Number(asked.page), pageSize: 20 }
    })
    mounted = await mountSuspended(AccountsPage, {
      route: `/admin/accounts${query}`,
      attachTo: document.body
    })
  }

  async function search(value: string) {
    const input = byTestId<HTMLInputElement>("accounts-search")!
    input.value = value
    input.dispatchEvent(new Event("input"))
    await flushPromises()
  }

  beforeEach(() => {
    clearNuxtData("moderation-accounts")
    answer = ({ status }) => (status === "banned" ? [banned] : [banned, free])
    total = undefined
  })

  it("lists every account, and says who is not banned", async () => {
    await openList()

    const [row, other, ...others] = allByTestId("account-row")
    expect(others).toEqual([])
    expect([...other!.children].map(text)).toEqual([
      "marsh.ash@example.org No public name",
      "Not banned",
      "–",
      "–",
      "–"
    ])
    expect([...row!.children].map(text)).toEqual([
      "ashgrove ashgrove@example.org",
      "Harassment Personal data",
      "January 21, 2027",
      "Your world names a real person.",
      "December 22, 2026"
    ])
    expect(row!.querySelector("a")!.getAttribute("href")).toBe(`/admin/accounts/${ACCOUNT_ID}`)
    expect(text(byTestId("account-card"))).toContain("Until January 21, 2027")
    expect(text(byTestId("account-card"))).toContain("Since December 22, 2026")
    expect(lastQuery()).toEqual({ status: "all", page: "1" })
  })

  it("keeps only the banned ones on demand, within the search", async () => {
    await openList("?q=ash&page=2")
    byTestId("accounts-status-banned")!.dispatchEvent(new MouseEvent("mousedown", { button: 0 }))
    await vi.waitFor(() => expect(allByTestId("account-row")).toHaveLength(1))
    expect(lastQuery()).toEqual({ status: "banned", q: "ash", page: "1" })
    expect(useRoute().query).toEqual({ status: "banned", q: "ash" })

    byTestId("accounts-status-all")!.dispatchEvent(new MouseEvent("mousedown", { button: 0 }))
    await vi.waitFor(() => expect(allByTestId("account-row")).toHaveLength(2))
    expect(useRoute().query).toEqual({ q: "ash" })
  })

  it("opens on the choice of its address", async () => {
    await openList("?status=banned")
    expect(byTestId("accounts-status-banned")!.getAttribute("aria-selected")).toBe("true")
    expect(allByTestId("account-row")).toHaveLength(1)
  })

  it("has pages, and goes to the last one from past the end", async () => {
    total = 45
    answer = ({ page }) => (Number(page) > 3 ? [] : [free])
    await openList("?page=9")
    expect(byTestId("accounts-empty")).toBeNull()
    await vi.waitFor(() => expect(allByTestId("account-row")).toHaveLength(1))
    expect(useRoute().query.page).toBe("3")

    const buttons = [...byTestId("moderation-pagination")!.querySelectorAll("button")]
    buttons.find((button) => text(button) === "2")!.click()
    await vi.waitFor(() => expect(lastQuery()).toMatchObject({ page: "2" }))
    expect(useRoute().query.page).toBe("2")
  })

  it("says so for a definitive ban without a note", async () => {
    answer = () => [{ ...banned, ban: { ...BAN, reasons: ["spam"], note: null, expiresAt: null } }]
    await openList()
    expect([...byTestId("account-row")!.children].map(text).slice(1, 4)).toEqual([
      "Spam",
      "Definitive",
      "No note."
    ])
  })

  it("searches from 3 characters", async () => {
    answer = ({ q }) => (q ? [banned, free] : [banned])
    await openList()
    await search("as")
    await search(" ash ")
    await vi.waitFor(() => expect(allByTestId("account-row")).toHaveLength(2))

    expect(lastQuery()).toMatchObject({ q: "ash" })
    expect(queries.some(({ q }) => q === "as")).toBe(false)
    expect(useRoute().query.q).toBe("ash")

    await search("a")
    await vi.waitFor(() => expect(allByTestId("account-row")).toHaveLength(1))
    expect(useRoute().query.q).toBeUndefined()
    expect(byTestId<HTMLInputElement>("accounts-search")!.value).toBe("a")
  })

  it("opens on the search of its address, and empties it with the address", async () => {
    await openList("?q=ash&page=2")
    expect(byTestId<HTMLInputElement>("accounts-search")!.value).toBe("ash")
    expect(lastQuery()).toMatchObject({ q: "ash", page: "2" })

    await useRouter().push("/admin/accounts")
    await vi.waitFor(() => expect(byTestId<HTMLInputElement>("accounts-search")!.value).toBe(""))
  })

  it("says when nobody is banned, or when nothing matches", async () => {
    answer = () => []
    await openList("?status=banned")
    expect(text(byTestId("accounts-empty"))).toBe("No account is banned.")
    await search("nobody")
    await vi.waitFor(() => expect(text(byTestId("accounts-empty"))).toBe("No account matches."))
  })
})
