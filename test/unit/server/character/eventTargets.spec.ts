import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import type { RPGDate } from "@@/models/Date"
import type { StoredTargetEvent } from "@@/server/utils/character/eventTargets"
import * as linkedCategories from "@@/server/utils/category/linkedCategories"

const siege = { id: 2, name: "War", color: "red" as const, hidden: false }
const plot = { id: 3, name: "Arson", color: "violet" as const, hidden: true }
const calendar = {
  id: 11,
  shortId: "tides",
  name: "Tides",
  state: "published" as const,
  moderation: null
}
const stored = (change: Partial<StoredTargetEvent> = {}): StoredTargetEvent => ({
  id: 7,
  title: "Siege",
  hidden: false,
  startDate: { day: 12, month: 0, year: 1204 },
  repeat: null,
  orphaned: false,
  removedMonths: null,
  moderation: null,
  category: siege,
  categoryLinks: [],
  calendar,
  ...change
})
const moderated = { hiddenAt: "2027-01-01T00:00:00Z" } as StoredTargetEvent["moderation"]

describe("toEventTarget", () => {
  let toEventTarget: typeof import("@@/server/utils/character/eventTargets").toEventTarget

  beforeAll(async () => {
    vi.stubGlobal("CATEGORY_FIELDS", "id")
    vi.stubGlobal("toSentCategories", linkedCategories.toSentCategories)
    const { toSentEvent } = await import("@@/server/utils/calendar/eventFields")
    vi.stubGlobal("toSentEvent", toSentEvent)
    ;({ toEventTarget } = await import("@@/server/utils/character/eventTargets"))
  })
  afterAll(() => vi.unstubAllGlobals())

  const writers = new Map([
    [11, ({ day, year }: RPGDate, removed?: string) => `${day} ${removed ?? "Frost"} ${year}`]
  ])
  const sent = (change?: Partial<StoredTargetEvent>) => toEventTarget(stored(change), writers)

  it("sends the event with its colour, its date written out and its calendar", () => {
    expect(sent()).toEqual({
      type: "event",
      id: 7,
      name: "Siege",
      color: "red",
      isPrivate: false,
      event: {
        date: { day: 12, month: 0, year: 1204 },
        writtenDate: "12 Frost 1204",
        repeats: false,
        isOrphaned: false,
        calendar: { id: 11, shortId: "tides", name: "Tides" }
      }
    })
    expect(sent({ repeat: { unit: "year", every: 1 } })?.event?.repeats).toBe(true)
    expect(sent({ category: null })?.color).toBeUndefined()
  })

  it.each<[string, Partial<StoredTargetEvent>]>([
    ["is private", { hidden: true }],
    ["has a private category", { category: plot }],
    ["has another private category", { categoryLinks: [{ secret: false, category: plot }] }],
    ["is hidden by moderators", { moderation: moderated }],
    ["is in a private calendar", { calendar: { ...calendar, state: "draft" } }],
    ["is in a calendar hidden by moderators", { calendar: { ...calendar, moderation: moderated } }],
    ["has lost its date", { orphaned: true }]
  ])("is private when it %s", (_, change) => {
    expect(sent(change)?.isPrivate).toBe(true)
  })

  it("stays public, in its own colour, with a private category hidden on it", () => {
    expect(
      sent({ category: null, categoryLinks: [{ secret: true, category: plot }] })
    ).toMatchObject({ isPrivate: false, color: undefined })
  })

  it("names the deleted month of a lost date", () => {
    const lost = {
      orphaned: true,
      startDate: { day: 12, month: -1, year: 1204 },
      removedMonths: { startDate: "Ember" }
    }
    expect(sent(lost)?.event).toMatchObject({ writtenDate: "12 Ember 1204", isOrphaned: true })
  })

  it("is left out when its calendar cannot be read", () => {
    expect(sent({ calendar: null })).toBeNull()
    expect(toEventTarget(stored(), new Map())).toBeNull()
  })
})
