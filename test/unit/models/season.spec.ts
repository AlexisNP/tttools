import { describe, expect, it } from "vitest"
import { moveSeasons, seasonIssues, seasonMonths, seasonOf, sortSeasons } from "@@/models/Season"

// 12 months: winter from the last month, as in the Gregorian calendar
const seasons = [
  { name: "Printemps", month: 2 },
  { name: "Hiver", month: 11 },
  { name: "Été", month: 5 },
  { name: "Automne", month: 8 }
]

describe("sortSeasons", () => {
  it("orders seasons by start month", () => {
    expect(sortSeasons(seasons).map((season) => season.name)).toEqual([
      "Printemps",
      "Été",
      "Automne",
      "Hiver"
    ])
  })
})

describe("seasonOf", () => {
  it("is the last season to start at or before the month", () => {
    expect(seasonOf(2, seasons)?.name).toBe("Printemps")
    expect(seasonOf(4, seasons)?.name).toBe("Printemps")
    expect(seasonOf(10, seasons)?.name).toBe("Automne")
    expect(seasonOf(11, seasons)?.name).toBe("Hiver")
  })

  it("carries the last season of the year into the next", () => {
    expect(seasonOf(0, seasons)?.name).toBe("Hiver")
    expect(seasonOf(1, seasons)?.name).toBe("Hiver")
  })

  it("is the only season all year round, and none without seasons", () => {
    expect(seasonOf(0, [{ name: "Saison", month: 3 }])?.name).toBe("Saison")
    expect(seasonOf(0, [])).toBeUndefined()
  })
})

describe("seasonMonths", () => {
  it("lists the months up to the next season's start", () => {
    expect(seasonMonths({ month: 2 }, seasons, 12)).toEqual([2, 3, 4])
    expect(seasonMonths({ month: 8 }, seasons, 12)).toEqual([8, 9, 10])
  })

  it("goes on past the end of the year", () => {
    expect(seasonMonths({ month: 11 }, seasons, 12)).toEqual([11, 0, 1])
  })

  it("covers the whole year when alone", () => {
    expect(seasonMonths({ month: 1 }, [{ month: 1 }], 3)).toEqual([1, 2, 0])
  })

  it("is empty for a month the calendar does not have", () => {
    expect(seasonMonths({ month: 12 }, seasons, 12)).toEqual([])
  })
})

describe("seasonIssues", () => {
  it("accepts no seasons, or one per start month", () => {
    expect(seasonIssues(12, [])).toEqual([])
    expect(seasonIssues(12, seasons)).toEqual([])
  })

  it("rejects a missing month and a start month used twice", () => {
    expect(seasonIssues(12, [{ month: 12 }])).toEqual([{ code: "unknown_month", season: 0 }])
    expect(seasonIssues(12, [{ month: 3 }, { month: 1 }, { month: 3 }])).toEqual([
      { code: "same_month", season: 2 }
    ])
  })
})

describe("moveSeasons", () => {
  it("moves each season with its first month, in start order", () => {
    // Months 0 and 1 swapped
    const moved = moveSeasons(
      [
        { name: "A", month: 0 },
        { name: "B", month: 1 },
        { name: "C", month: 2 }
      ],
      (oldIndex) => [1, 0, 2][oldIndex],
      3
    )

    expect(moved).toEqual([
      { name: "B", month: 0 },
      { name: "A", month: 1 },
      { name: "C", month: 2 }
    ])
  })

  it("starts a season with its next month when its first is deleted", () => {
    // Month 2 deleted: Printemps starts with month 3, which becomes 2
    const moved = moveSeasons(
      seasons,
      (oldIndex) => (oldIndex === 2 ? undefined : oldIndex < 2 ? oldIndex : oldIndex - 1),
      12
    )

    expect(moved).toEqual([
      { name: "Printemps", month: 2 },
      { name: "Été", month: 4 },
      { name: "Automne", month: 7 },
      { name: "Hiver", month: 10 }
    ])
  })

  it("goes on past the end of the year to find the next month", () => {
    // Month 11 deleted: Hiver starts with month 0
    const moved = moveSeasons(seasons, (oldIndex) => (oldIndex === 11 ? undefined : oldIndex), 12)

    expect(moved.find((season) => season.name === "Hiver")?.month).toBe(0)
  })

  it("drops a season none of whose months are left, keeping the others' months", () => {
    // Months 2 to 4 deleted: month 1 stays in winter, month 5 in summer
    const moved = moveSeasons(
      seasons,
      (oldIndex) => (oldIndex < 2 ? oldIndex : oldIndex > 4 ? oldIndex - 3 : undefined),
      12
    )

    expect(moved).toEqual([
      { name: "Été", month: 2 },
      { name: "Automne", month: 5 },
      { name: "Hiver", month: 8 }
    ])
  })

  it("keeps each season's colour", () => {
    const moved = moveSeasons(
      [{ name: "Hiver", month: 1, color: "sky" as const }],
      (oldIndex) => (oldIndex === 1 ? undefined : oldIndex),
      3
    )

    expect(moved).toEqual([{ name: "Hiver", month: 2, color: "sky" }])
  })

  it("drops every season when no month is left", () => {
    expect(moveSeasons(seasons, () => undefined, 12)).toEqual([])
  })
})
