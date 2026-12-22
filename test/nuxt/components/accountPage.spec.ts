import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, type EventHandler } from "h3"
import type { AccountDeletion, AccountOverview } from "@@/models/Account"
import AccountPage from "~/pages/my/account.vue"
import { useToast } from "~/components/ui/toast"
import { claims, GM_ID } from "../fixtures"
import { spyDownloads, type Download } from "../helpers"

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

const byTestId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.body.querySelector<T>(`[data-testid="${id}"]`)
const text = (element: Element | null | undefined) =>
  element?.textContent?.replace(/\s+/g, " ").trim() ?? ""
const items = (id: string) => [...(byTestId(id)?.querySelectorAll("li") ?? [])].map(text)
const toasts = () => useToast().toasts.value.map(({ title }) => title)

let mounted: { unmount: () => void } | undefined
let downloads: Download[] = []
let overview: AccountOverview
let post: EventHandler
let del: EventHandler

async function openPage() {
  mounted = await mountSuspended(AccountPage, { attachTo: document.body })
  await vi.waitFor(() => expect(byTestId("account-loading")).toBeNull())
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
    deletionDays: 14,
    deletion: null,
    profile: { name: null, nameRemoved: false }
  }
  post = () => ({ deletion: closed })
  del = () => ({ deletion: null })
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
  it("lists what is erased, without what the account has none of", async () => {
    await openPage()

    expect(text(document.body)).toContain(`Signed in as ${claims(GM_ID).email}`)
    expect(text(document.body)).toContain("is erased 14 days later")
    expect(items("account-erased")).toEqual([
      "2 worlds",
      "1 calendar",
      "148 events",
      "your e-mail address, name and sign-in history",
      "reports and moderators' decisions about your content"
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
      "Account restored. Your published worlds and calendars are visible again."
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
