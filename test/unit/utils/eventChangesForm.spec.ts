import { describe, expect, it } from "vitest"
import { EVENT_LOCATION_MAX } from "../../../models/CalendarEvent"
import {
  isValidFormEventChanges,
  toEventChanges,
  toFormEventChanges,
  type FormEventChanges
} from "../../../app/utils/eventChangesForm"

const form = (changes: Partial<FormEventChanges> = {}) => ({ ...toFormEventChanges(), ...changes })

describe("changes to several events, as the form holds them", () => {
  it("changes nothing when it opens, which cannot be saved", () => {
    expect(toEventChanges(form())).toEqual({})
    expect(isValidFormEventChanges(form())).toBe(false)
  })

  it("sends only the fields that change", () => {
    expect(toEventChanges(form({ category: "3" }))).toEqual({ category: 3 })
    expect(toEventChanges(form({ category: "none" }))).toEqual({ category: null })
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
})
