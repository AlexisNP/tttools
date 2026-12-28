import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarEventCharacter } from "#components"
import type { CalendarCharacter } from "@@/models/Characters"
import type { CharacterDate } from "#shared/utils/calendar"

afterEach(() => useNuxtApp().$i18n.setLocale("en"))

describe("a character's date on the calendar", () => {
  const ysolde: CalendarCharacter = {
    id: 1,
    shortId: "ysolde",
    name: "Ysolde Marrow",
    hidden: false
  }
  const day = { day: 8, month: 1, year: 3209 }
  const birthday: CharacterDate = { kind: "birthday", date: day, age: 34 }

  const mount = async (date: CharacterDate, extra: Partial<CalendarCharacter> = {}) =>
    (
      await mountSuspended(CalendarEventCharacter, {
        props: { character: { ...ysolde, ...extra }, date }
      })
    ).get("button")
  const text = (tile: Awaited<ReturnType<typeof mount>>) => tile.get(".truncate").text()

  it("names the character, then the date", async () => {
    expect(text(await mount({ kind: "birth", date: day }))).toBe("Ysolde Marrow, birth")
    expect(text(await mount({ kind: "death", date: day }))).toBe("Ysolde Marrow, death")

    const tile = await mount(birthday)
    expect(text(tile)).toBe("Ysolde Marrow, 34")
    expect(tile.get(".sr-only").text()).toBe("Birthday")
  })

  it("does so in French", async () => {
    await useNuxtApp().$i18n.setLocale("fr")
    expect(text(await mount({ kind: "birth", date: day }))).toBe("Ysolde Marrow, naissance")
    expect(text(await mount({ kind: "death", date: day }))).toBe("Ysolde Marrow, décès")
    expect((await mount(birthday)).get(".sr-only").text()).toBe("Anniversaire")
  })

  it("has a dashed border when only the GM sees the date", async () => {
    const isDashed = async (date: CharacterDate, extra?: Partial<CalendarCharacter>) =>
      (await mount(date, extra)).classes("is-hidden")

    expect(await isDashed(birthday)).toBe(false)
    expect(await isDashed(birthday, { hidden: true })).toBe(true)
    expect(await isDashed(birthday, { hiddenBirth: true })).toBe(true)
    expect(await isDashed(birthday, { hiddenDeath: true })).toBe(false)
    expect(await isDashed({ kind: "death", date: day }, { hiddenDeath: true })).toBe(true)
  })

  it("says when moderation hid the character", async () => {
    const tile = await mount(birthday, {
      hidden: true,
      moderation: { hiddenAt: "2026-12-27T00:00:00Z" }
    })
    expect(tile.classes()).toContain("is-moderated")
    expect(tile.classes()).not.toContain("is-hidden")
    expect(tile.text()).toContain("Hidden by moderation")
  })
})
