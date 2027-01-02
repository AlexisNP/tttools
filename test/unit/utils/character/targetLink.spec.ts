import { describe, expect, it } from "vitest"
import type { RelationshipTarget } from "@@/models/Relationships"
import { targetLink } from "~/utils/character/targetLink"

const siege = (isOrphaned = false): RelationshipTarget => ({
  type: "event",
  id: 4,
  name: "Siege",
  isPrivate: false,
  event: {
    date: { day: 12, month: 0, year: -3 },
    writtenDate: "12 Frost -3",
    repeats: false,
    isOrphaned,
    calendar: { id: 9, shortId: "tides", name: "Tides" }
  }
})

describe("targetLink", () => {
  it("leads to a character's page", () => {
    const ilse: RelationshipTarget = {
      type: "character",
      id: 1,
      shortId: "ilse",
      name: "Ilse",
      isPrivate: false
    }
    expect(targetLink(ilse, false)).toBe("/my/characters/1")
    expect(targetLink(ilse, true)).toBe("/characters/ilse")
    expect(targetLink({ ...ilse, shortId: undefined }, true)).toBeUndefined()
  })

  it("leads to an event's day on its calendar, or to the page that fixes its date", () => {
    expect(targetLink(siege(), false)).toBe("/my/calendars/9?day=12&month=0&year=-3")
    expect(targetLink(siege(), true)).toBe("/calendars/tides?day=12&month=0&year=-3")
    expect(targetLink(siege(true), false)).toBe("/my/calendars/9/events/orphans")
  })

  it("leads nowhere for a category", () => {
    expect(
      targetLink({ type: "category", id: 1, name: "rebels", isPrivate: false }, false)
    ).toBeUndefined()
  })
})
