import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { FieldError } from "#components"

describe("FieldError", () => {
  it("starts the message with the error prefix, so it does not rest on its colour", async () => {
    const wrapper = await mountSuspended(FieldError, {
      props: { id: "name-error" },
      slots: { default: () => "Another month already has this name." }
    })

    expect(wrapper.text()).toBe("Error: Another month already has this name.")
    expect(wrapper.attributes("id")).toBe("name-error")
    expect(wrapper.find("svg").attributes("aria-hidden")).toBe("true")
  })

  it("writes the prefix in the user's language", async () => {
    await useNuxtApp().$i18n.setLocale("fr")
    try {
      const wrapper = await mountSuspended(FieldError, {
        slots: { default: () => "Un autre mois porte déjà ce nom." }
      })

      expect(wrapper.text()).toBe("Erreur : Un autre mois porte déjà ce nom.")
    } finally {
      await useNuxtApp().$i18n.setLocale("en")
    }
  })
})
