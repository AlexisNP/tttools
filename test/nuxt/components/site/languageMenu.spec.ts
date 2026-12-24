import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { LanguageMenu } from "#components"

const items = () => [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')]

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined

async function openMenu() {
  const wrapper = await mountSuspended(LanguageMenu, { attachTo: document.body })
  mounted = wrapper
  const button = wrapper.get('[data-testid="language-menu"]')
  await button.trigger("keydown", { key: "Enter" })
  await flushPromises()
  return button
}

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  await useNuxtApp().$i18n.setLocale("en")
})

describe("LanguageMenu", () => {
  it("lists the languages", async () => {
    const button = await openMenu()

    expect(button.attributes("aria-label")).toBe("Language")
    expect(button.attributes("aria-expanded")).toBe("true")
    expect(items().map((item) => item.textContent?.trim())).toEqual(["Français", "English"])
  })

  it("changes the language and closes", async () => {
    const button = await openMenu()

    items()[0]!.click()
    await flushPromises()

    expect(useNuxtApp().$i18n.locale.value).toBe("fr")
    expect(button.attributes("aria-label")).toBe("Langue")
    expect(button.attributes("aria-expanded")).toBe("false")
  })
})
