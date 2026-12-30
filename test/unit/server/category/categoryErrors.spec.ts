import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import * as apiErrors from "@@/server/utils/request/apiErrors"

describe("database errors of categories", () => {
  let ofCalendar: (message: string) => unknown
  let ofCharacters: (message: string) => unknown

  beforeAll(async () => {
    vi.stubGlobal("createError", (error: object) => error)
    for (const [name, helper] of Object.entries(apiErrors)) vi.stubGlobal(name, helper)
    for (const [name, helper] of Object.entries(
      await import("@@/server/utils/category/categories")
    )) {
      vi.stubGlobal(name, helper)
    }
    const calendar = await import("@@/server/utils/calendar/calendarCategories")
    const characters = await import("@@/server/utils/character/characterCategories")
    ofCalendar = calendar.categoriesError
    ofCharacters = characters.characterCategoriesError
  })
  afterAll(() => vi.unstubAllGlobals())

  it.each([
    ["same_category_name", "same_name"],
    ["unknown_category", "unknown_category"],
    ["too_many_categories", "too_many_categories"]
  ])("answers %s with the same code for events and characters", (message, code) => {
    const answer = { statusCode: 401, data: { errors: [{ path: ["categories"], code }] } }
    expect(ofCalendar(message)).toMatchObject(answer)
    expect(ofCharacters(message)).toMatchObject(answer)
  })

  it("leaves other errors to the calendar, and calls those of characters unknown", () => {
    expect(ofCalendar("too_many_moons")).toBeUndefined()
    expect(ofCharacters("too_many_moons")).toMatchObject({ status: 500 })
  })
})
