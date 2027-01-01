import { describe, expect, it } from "vitest"
import { EVENT_LOCATION_MAX } from "@@/models/CalendarEvent"
import { DATE_SHIFT_MAX } from "@@/models/Date"
import type { CategoryChangeMap } from "~/utils/category/categoryChanges"
import {
  isValidFormEventChanges,
  toEventChanges,
  toFormEventChanges,
  type FormEventChanges
} from "~/utils/events/eventChangesForm"

const form = (changes: Partial<FormEventChanges> = {}) => ({ ...toFormEventChanges(), ...changes })

describe("changes to several events, as the form holds them", () => {
  it("changes nothing when it opens, which cannot be saved", () => {
    expect(toEventChanges(form())).toEqual({})
    expect(isValidFormEventChanges(form())).toBe(false)
  })

  it("sends only the fields that change", () => {
    const categories: CategoryChangeMap = new Map([
      [3, "add"],
      [4, "remove"]
    ])
    expect(toEventChanges(form({ categories }))).toEqual({
      addCategoryIds: [3],
      removeCategoryIds: [4]
    })
    expect(isValidFormEventChanges(form({ categories }))).toBe(true)
    expect(toEventChanges(form({ visibility: "public" }))).toEqual({ hidden: false })
    expect(toEventChanges(form({ visibility: "hidden" }))).toEqual({ hidden: true })
    expect(toEventChanges(form({ place: "remove", newPlace: "Ford" }))).toEqual({ location: null })
    expect(toEventChanges(form({ place: "change", newPlace: "  Ford " }))).toEqual({
      location: "Ford"
    })
  })

  it("needs a place that is not blank or too long to change it", () => {
    const place = (newPlace: string) =>
      isValidFormEventChanges(form({ visibility: "hidden", place: "change", newPlace }))

    expect(place("Ford")).toBe(true)
    expect(place("   ")).toBe(false)
    expect(place("a".repeat(EVENT_LOCATION_MAX))).toBe(true)
    expect(place("a".repeat(EVENT_LOCATION_MAX + 1))).toBe(false)
  })

  it("moves the dates later or earlier", () => {
    expect(toEventChanges(form({ dates: "later", amount: "2", unit: "months" }))).toEqual({
      shift: { amount: 2, unit: "months" }
    })
    expect(toEventChanges(form({ dates: "earlier", amount: " 10 " }))).toEqual({
      shift: { amount: -10, unit: "days" }
    })
    expect(isValidFormEventChanges(form({ dates: "earlier" }))).toBe(true)
  })

  it("needs a whole amount from 1 to move the dates, even when something else changes", () => {
    const amount = (value: string) =>
      isValidFormEventChanges(form({ visibility: "hidden", dates: "later", amount: value }))

    expect(amount(String(DATE_SHIFT_MAX))).toBe(true)
    for (const refused of ["", " ", "0", "-3", "1.5", "abc", String(DATE_SHIFT_MAX + 1)]) {
      expect(amount(refused), refused).toBe(false)
    }
    expect(isValidFormEventChanges(form({ visibility: "hidden", amount: "" }))).toBe(true)
  })
})
