import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { UserCTA } from "#components"
import { claims, GM_ID } from "../../fixtures"

const { user, auth } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return {
    user: ref<Record<string, unknown> | null>(null),
    auth: {
      signInWithOAuth: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(async () => ({ error: null }))
    }
  }
})
mockNuxtImport("useSupabaseUser", () => () => user)
mockNuxtImport("useSupabaseClient", () => () => ({ auth }))

const menuItems = () =>
  [...document.body.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent?.trim())

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined

async function openMenu() {
  const wrapper = await mountSuspended(UserCTA, { attachTo: document.body })
  mounted = wrapper
  await flushPromises() // <ClientOnly> renders after mount
  // Opened with the keyboard: happy-dom's synthetic pointer events don't satisfy Reka's trigger
  await wrapper.find('button[aria-haspopup="menu"]').trigger("keydown", { key: "Enter" })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  user.value = null
  vi.clearAllMocks()
})

afterEach(async () => {
  // Unmount first: clearing the DOM under an open menu makes Vue's later unmount fail
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  await useNuxtApp().$i18n.setLocale("en")
})

describe("user menu", () => {
  it("offers to log in to visitors", async () => {
    await openMenu()

    expect(menuItems()).toContain("Log in")
    expect(menuItems()).not.toContain("Log out")
  })

  it("logs in with Google and comes back to the dashboard", async () => {
    await openMenu()

    const login = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (i) => i.textContent?.trim() === "Log in"
    )!
    login.click()
    await flushPromises()

    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: expect.stringMatching(/\/my\/$/) }
    })
  })

  it("shows visitors an Account button", async () => {
    const wrapper = await mountSuspended(UserCTA, { attachTo: document.body })
    mounted = wrapper
    await flushPromises()

    expect(wrapper.get('button[aria-haspopup="menu"]').text()).toBe("Account")
  })

  it("names the button after the user, or Account when the user has no name", async () => {
    user.value = claims(GM_ID)
    const named = await mountSuspended(UserCTA, { attachTo: document.body })
    await flushPromises()
    expect(named.get('button[aria-haspopup="menu"]').text()).toBe("Test User")
    named.unmount()

    user.value = { ...claims(GM_ID), user_metadata: {} }
    const unnamed = await mountSuspended(UserCTA, { attachTo: document.body })
    mounted = unnamed
    await flushPromises()
    expect(unnamed.get('button[aria-haspopup="menu"]').text()).toBe("Account")
  })

  it("greets a logged-in user and offers to log out", async () => {
    user.value = claims(GM_ID)
    await openMenu()

    expect(document.body.textContent).toContain(claims(GM_ID).email)
    expect(menuItems()).toContain("Log out")
    expect(menuItems()).not.toContain("Log in")
  })

  it("leads to the account settings, for logged-in users only", async () => {
    await openMenu()
    expect(menuItems()).not.toContain("Account settings")
    mounted!.unmount()
    document.body.innerHTML = ""

    user.value = claims(GM_ID)
    await openMenu()
    const link = document.body.querySelector('[data-testid="account-link"]')!
    expect(link.textContent!.trim()).toBe("Account settings")
    expect(link.getAttribute("href")).toBe("/my/account")
    expect(menuItems().slice(-2)).toEqual(["Account settings", "Log out"])
  })

  it("changes the language from its submenu, which stays open", async () => {
    await openMenu()
    const item = (name: string) =>
      [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
        (i) => i.textContent?.trim() === name
      )

    item("Language")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await flushPromises()
    item("Français")!.click()
    await flushPromises()

    expect(useNuxtApp().$i18n.locale.value).toBe("fr")
    expect(item("Français")).toBeDefined()
    expect(item("Langue")).toBeDefined()
  })

  it("logs out", async () => {
    user.value = claims(GM_ID)
    await openMenu()

    const logout = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (i) => i.textContent?.trim() === "Log out"
    )!
    logout.click()
    await flushPromises()

    expect(auth.signOut).toHaveBeenCalledOnce()
  })
})
