import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, readBody, type EventHandler } from "h3"
import type { AccountDeletion, AccountOverview } from "@@/models/Account"
import type { AccountBan } from "@@/models/Moderation"
import AccountPage from "~/pages/my/account.vue"
import { useToast } from "~/components/ui/toast"
import { claims, GM_ID } from "../../fixtures"
import { spyDownloads, type Download, byTestId, text } from "../../helpers"

const { user, auth } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return {
    user: ref<Record<string, unknown> | null>(null),
    auth: { signOut: vi.fn(async () => ({ error: null })) }
  }
})
mockNuxtImport("useSupabaseUser", () => () => user)
mockNuxtImport("useSupabaseClient", () => () => ({ auth }))

const NOW = new Date("2026-12-22T12:00:00Z")
const closed: AccountDeletion = {
  requestedAt: NOW.toISOString(),
  dueAt: "2027-01-05T12:00:00Z"
}

const items = (id: string) => [...(byTestId(id)?.querySelectorAll("li") ?? [])].map(text)
const toasts = () => useToast().toasts.value.map(({ title }) => title)

let mounted: { unmount: () => void } | undefined
let downloads: Download[] = []
let overview: AccountOverview
let post: EventHandler
let del: EventHandler
let patch: EventHandler
let sentNames: unknown[]

async function openPage() {
  mounted = await mountSuspended(AccountPage, { attachTo: document.body })
  await vi.waitFor(() => expect(byTestId("account-loading")).toBeNull())
}

async function saveName(name: string) {
  const input = byTestId<HTMLInputElement>("public-name-input")!
  input.value = name
  input.dispatchEvent(new Event("input"))
  await flushPromises()
  byTestId("public-name-save")!.click()
  await flushPromises()
}

async function openDialog() {
  byTestId("account-delete")!.click()
  await vi.waitFor(() => expect(byTestId("account-delete-dialog")).not.toBeNull())
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW })
  downloads = spyDownloads()
  user.value = claims(GM_ID)
  clearNuxtState("account-deletion")
  clearNuxtData("account-overview")
  useToast().toasts.value.forEach(({ id }) => useToast().dismiss(id))
  overview = {
    worlds: 2,
    calendars: 1,
    events: 148,
    characters: 0,
    banners: 0,
    portraits: 0,
    deletionDays: 14,
    deletion: null,
    ban: null,
    profile: { name: null, nameRemoved: false, isPublic: false }
  }
  post = () => ({ deletion: closed })
  del = () => ({ deletion: null })
  sentNames = []
  patch = async (event) => {
    const { name } = await readBody(event)
    sentNames.push(name)
    return { name, nameRemoved: false, isPublic: !!name }
  }
  registerEndpoint("/api/account/profile", { method: "PATCH", handler: (event) => patch(event) })
  registerEndpoint("/api/account", () => overview)
  registerEndpoint("/api/account/deletion", { method: "GET", handler: () => ({ deletion: null }) })
  registerEndpoint("/api/account/deletion", { method: "POST", handler: (event) => post(event) })
  registerEndpoint("/api/account/deletion", { method: "DELETE", handler: (event) => del(event) })
  registerEndpoint("/api/account/export", () => ({ account: { email: null }, worlds: [] }))
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("account page", () => {
  it("counts the characters and their portraits", async () => {
    Object.assign(overview, { characters: 3, portraits: 1 })
    await openPage()
    expect(items("account-erased").slice(3, 5)).toEqual(["3 characters", "1 portrait"])
  })

  it("lists what is erased, without what the account has none of", async () => {
    await openPage()

    expect(text(document.body)).toContain(`Signed in as ${claims(GM_ID).email}`)
    expect(text(document.body)).toContain("is erased 14 days later")
    expect(items("account-erased")).toEqual([
      "2 worlds",
      "1 calendar",
      "148 events",
      "your e-mail address, name and sign-in history",
      "reports and moderators' decisions about your content and account"
    ])
    expect(byTestId("account-closed")).toBeNull()
  })

  it("mentions Google to people who sign in with it only", async () => {
    await openPage()
    expect(items("account-kept")).toHaveLength(3)
    expect(byTestId("account-privacy")!.getAttribute("href")).toBe("/privacy")

    user.value = { ...claims(GM_ID), app_metadata: { provider: "google", providers: ["google"] } }
    await flushPromises()
    expect(items("account-kept")[3]).toBe(
      "TTTools in the list of apps linked to your Google account. You can remove it there ."
    )
    const link = byTestId("account-kept")!.querySelector("a")!
    expect(link.href).toBe("https://myaccount.google.com/connections")
    expect(link.rel).toBe("noopener")
  })

  it("gives the date in the dialog, which stays open after a download", async () => {
    await openPage()
    await openDialog()
    const dialog = byTestId("account-delete-dialog")!

    expect(text(dialog)).toContain("is erased on January 5, 2027")
    dialog.querySelector<HTMLElement>('[data-testid="account-export"]')!.click()
    await vi.waitFor(() => expect(downloads).toHaveLength(1))
    await vi.waitFor(() => expect(toasts()).toContain("Data downloaded"))
    expect(byTestId("account-delete-dialog")).not.toBeNull()
    expect(byTestId("account-closed")).toBeNull()
  })

  it("closes the account, says until when, and restores it", async () => {
    await openPage()
    await openDialog()
    byTestId("account-delete-confirm")!.click()
    await vi.waitFor(() => expect(byTestId("account-closed")).not.toBeNull())

    expect(byTestId("account-delete-dialog")).toBeNull()
    expect(byTestId("account-delete")).toBeNull()
    expect(text(byTestId("account-closed"))).toContain("It is erased on January 5, 2027")
    expect(text(document.body)).toContain("What is erased on January 5, 2027")
    expect(byTestId("account-export")).not.toBeNull()
    await vi.waitFor(() => expect(text(document.activeElement)).toBe("Your account is closed"))

    byTestId("account-restore")!.click()
    await vi.waitFor(() => expect(byTestId("account-closed")).toBeNull())
    expect(byTestId("account-delete")).not.toBeNull()
    expect(toasts()).toContain(
      "Account restored. Your public worlds, calendars and characters are visible again."
    )
    expect(text(document.activeElement)).toBe("Account settings")
  })

  it("opens closed for a closed account, and signs out from there", async () => {
    overview = { ...overview, deletion: closed }
    await openPage()

    expect(byTestId("account-closed")).not.toBeNull()
    expect(byTestId("account-delete")).toBeNull()
    byTestId("account-sign-out")!.click()
    await flushPromises()
    expect(auth.signOut).toHaveBeenCalledOnce()
  })

  it("stays as it was when closing or restoring fails", async () => {
    const fails = () => {
      throw createError({ statusCode: 500 })
    }
    post = fails
    del = fails

    await openPage()
    await openDialog()
    byTestId("account-delete-confirm")!.click()
    await vi.waitFor(() =>
      expect(toasts()).toContain("This could not be done. Try again in a few minutes.")
    )
    expect(byTestId("account-delete-dialog")).not.toBeNull()
    expect(byTestId("account-closed")).toBeNull()

    mounted!.unmount()
    document.body.innerHTML = ""
    overview = { ...overview, deletion: closed }
    await openPage()
    byTestId("account-restore")!.click()
    await vi.waitFor(() =>
      expect(byTestId<HTMLButtonElement>("account-restore")!.disabled).toBe(false)
    )
    expect(byTestId("account-closed")).not.toBeNull()
  })

  it("offers no deletion when the account cannot be read, only the download", async () => {
    registerEndpoint("/api/account", () => {
      throw createError({ statusCode: 500 })
    })
    await openPage()

    expect(byTestId("card-error")).not.toBeNull()
    expect(byTestId("account-delete")).toBeNull()
    expect(byTestId("account-export")).not.toBeNull()
  })
})

describe("ban notice", () => {
  const ban: AccountBan = {
    reasons: ["personal_data", "harassment"],
    note: "<p>Your world names a <strong>real</strong> person.</p>",
    expiresAt: "2027-01-21T12:00:00Z",
    createdAt: NOW.toISOString()
  }
  const title = () => text(byTestId("account-banned")!.querySelector("h2"))

  it("is absent without a ban", async () => {
    await openPage()
    expect(byTestId("account-banned")).toBeNull()
    expect(byTestId("public-name")).not.toBeNull()
  })

  it("says until when, why, and how to appeal", async () => {
    overview = { ...overview, ban }
    await openPage()
    const notice = byTestId("account-banned")!

    expect(title()).toBe("Your account is banned until January 21, 2027")
    expect(document.getElementById(notice.getAttribute("aria-labelledby")!)).toBe(
      notice.querySelector("h2")
    )
    expect(text(notice)).toContain(
      "Until then, only you can see your worlds, calendars and characters"
    )
    expect(items("account-banned-reasons")).toEqual(["Personal data", "Harassment"])
    expect(byTestId("account-banned-note")!.innerHTML).toBe(ban.note)
    expect(text(notice)).toContain("This goes against the rules of the site.")
    expect(notice.querySelector('a[href="/rules"]')).not.toBeNull()
    expect(text(notice)).toContain("Do you disagree? Write to rpg@alexcreates.fr.")
    expect(byTestId("account-banned-appeal")!.getAttribute("href")).toBe(
      "mailto:rpg@alexcreates.fr?subject=Appeal%20of%20a%20ban"
    )
  })

  it("leaves the download and the deletion, not the public name", async () => {
    overview = { ...overview, ban }
    await openPage()

    expect(byTestId("public-name")).toBeNull()
    expect(byTestId("account-export")).not.toBeNull()
    expect(byTestId("account-delete")).not.toBeNull()
  })

  it("gives the time of the end of a one-day ban", async () => {
    const expiresAt = "2026-12-23T12:00:00Z"
    overview = { ...overview, ban: { ...ban, expiresAt } }
    await openPage()

    const time = new Date(expiresAt).toLocaleTimeString("en-US", { timeStyle: "short" })
    expect(title()).toBe(
      `Your account is banned until December 23, 2026 at ${time.replace(/\s/g, " ")}`
    )
  })

  it("has no date for a definitive ban, and no note for spam alone", async () => {
    overview = { ...overview, ban: { ...ban, reasons: ["spam"], note: null, expiresAt: null } }
    await openPage()

    expect(title()).toBe("Your account is banned")
    expect(text(byTestId("account-banned"))).toContain("This ban has no end date.")
    expect(items("account-banned-reasons")).toEqual(["Spam"])
    expect(byTestId("account-banned-note")).toBeNull()
  })

  it("comes under the notice of a closed account, and stays once it is restored", async () => {
    overview = { ...overview, ban, deletion: closed }
    await openPage()
    const notice = byTestId("account-banned")!
    expect(byTestId("account-closed")!.nextElementSibling).toBe(notice)
    expect(text(notice)).not.toContain("You can still")

    byTestId("account-restore")!.click()
    await vi.waitFor(() => expect(byTestId("account-closed")).toBeNull())
    expect(text(byTestId("account-banned"))).toContain("You can still download your data")
    expect(byTestId("public-name")).toBeNull()
    expect(toasts()).toContain("Account restored.")
  })
})

describe("public name", () => {
  const input = () => byTestId<HTMLInputElement>("public-name-input")!
  const describedBy = () =>
    input()
      .getAttribute("aria-describedby")!
      .split(" ")
      .map((id) => text(document.getElementById(id)))

  it("comes first, with the saved name and a link to the profile", async () => {
    overview = {
      ...overview,
      profile: { ...overview.profile, name: "Tarn Hollow", isPublic: true }
    }
    await openPage()

    expect(text(document.body.querySelector("h2"))).toBe("Your public profile")
    expect(input().value).toBe("Tarn Hollow")
    expect(input().labels?.[0]?.textContent?.trim()).toBe("Public name")
    expect(describedBy()).toEqual([
      '2 to 40 characters. Leave it empty to stay "an unnamed author".'
    ])
    expect(byTestId("public-name-see")!.getAttribute("href")).toBe(`/users/${GM_ID}`)
    expect(byTestId("public-name-removed")).toBeNull()
  })

  it("saves the name as others will see it, then clears it", async () => {
    await openPage()
    await saveName("  Tarn   Hollow ")
    await vi.waitFor(() => expect(toasts()).toContain("Public name saved."))
    expect(sentNames).toEqual(["Tarn Hollow"])
    expect(input().value).toBe("Tarn Hollow")

    await saveName("  ")
    await vi.waitFor(() => expect(sentNames).toEqual(["Tarn Hollow", null]))
    await vi.waitFor(() => expect(input().value).toBe(""))
  })

  it("links to the profile only when there is one to see", async () => {
    await openPage()
    expect(byTestId("public-name-see")).toBeNull()

    await saveName("Tarn")
    await vi.waitFor(() => expect(byTestId("public-name-see")).not.toBeNull())
    await saveName("")
    await vi.waitFor(() => expect(byTestId("public-name-see")).toBeNull())

    mounted!.unmount()
    document.body.innerHTML = ""
    overview = { ...overview, profile: { ...overview.profile, isPublic: true } }
    await openPage()
    expect(byTestId("public-name-see")).not.toBeNull()
  })

  it("explains a refused name and sends nothing until it is fixed", async () => {
    await openPage()
    await saveName("tarn@example.org")
    expect(text(byTestId("public-name-error"))).toBe(
      'Error: Choose a name without "@", because everyone will see it.'
    )
    expect(input().getAttribute("aria-invalid")).toBe("true")
    expect(describedBy()).toHaveLength(2)
    expect(document.activeElement).toBe(input())

    await saveName("T")
    expect(text(byTestId("public-name-error"))).toBe("Error: Use 2 to 40 characters.")
    expect(sentNames).toEqual([])

    await saveName("Tarn")
    await vi.waitFor(() => expect(sentNames).toEqual(["Tarn"]))
    expect(byTestId("public-name-error")).toBeNull()
    expect(input().getAttribute("aria-invalid")).toBeNull()
  })

  it("says a moderator removed the name until another one is saved", async () => {
    overview = { ...overview, profile: { ...overview.profile, nameRemoved: true } }
    await openPage()
    const notice = byTestId("public-name-removed")!
    expect(text(notice)).toContain("it went against the rules of the site")
    expect(notice.querySelector("a")!.getAttribute("href")).toBe("/rules")

    await saveName("Tarn")
    await vi.waitFor(() => expect(byTestId("public-name-removed")).toBeNull())
    expect(input().value).toBe("Tarn")
  })

  it("explains that a removed name cannot come back, until it changes", async () => {
    patch = () => {
      throw createError({
        statusCode: 401,
        data: { errors: [{ path: ["name"], code: "name_removed", message: "Refusé" }] }
      })
    }
    overview = { ...overview, profile: { ...overview.profile, nameRemoved: true } }
    await openPage()
    await saveName("Tarn")
    await vi.waitFor(() =>
      expect(text(byTestId("public-name-error"))).toBe(
        "Error: A moderator removed this name. Choose another one."
      )
    )
    expect(toasts()).not.toContain("This could not be done. Try again in a few minutes.")
    expect(input().value).toBe("Tarn")
    expect(document.activeElement).toBe(input())
    expect(byTestId("public-name-removed")).not.toBeNull()

    input().value = "Wren"
    input().dispatchEvent(new Event("input"))
    await vi.waitFor(() => expect(byTestId("public-name-error")).toBeNull())
  })

  it("keeps what was typed when saving fails", async () => {
    patch = () => {
      throw createError({ statusCode: 500 })
    }
    await openPage()
    await saveName("Tarn")
    await vi.waitFor(() =>
      expect(toasts()).toContain("This could not be done. Try again in a few minutes.")
    )
    expect(input().value).toBe("Tarn")
    expect(byTestId<HTMLButtonElement>("public-name-save")!.disabled).toBe(false)
  })

  it("is absent while the account is closed", async () => {
    overview = { ...overview, deletion: closed }
    await openPage()
    expect(byTestId("public-name")).toBeNull()

    byTestId("account-restore")!.click()
    await vi.waitFor(() => expect(byTestId("public-name")).not.toBeNull())
  })
})
