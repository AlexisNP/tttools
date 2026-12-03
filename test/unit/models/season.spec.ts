import { describe, expect, it } from "vitest"
import {
  compareSeasonStarts,
  moveSeasons,
  seasonEnd,
  seasonIssues,
  seasonMonths,
  seasonOf,
  sortSeasons
} from "@@/models/Season"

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

// 12 months of 30 days; the same seasons, from the 21st as on Earth (Hiver on day 1 of month 11)
const midMonth = [
  { name: "Printemps", month: 2, day: 21 },
  { name: "Été", month: 5, day: 21 },
  { name: "Automne", month: 8, day: 21 },
  { name: "Hiver", month: 11 }
]
const thirtyDays = Array.from({ length: 12 }, () => 30)

describe("compareSeasonStarts", () => {
  it("orders by month, then day (1 when missing)", () => {
    expect(compareSeasonStarts({ month: 1, day: 30 }, { month: 2 })).toBeLessThan(0)
    expect(compareSeasonStarts({ month: 2, day: 2 }, { month: 2 })).toBeGreaterThan(0)
    expect(compareSeasonStarts({ month: 2, day: 1 }, { month: 2 })).toBe(0)
  })

  it("orders several seasons starting in one month by day", () => {
    expect(
      sortSeasons([
        { name: "B", month: 3, day: 20 },
        { name: "C", month: 4 },
        { name: "A", month: 3 }
      ]).map((season) => season.name)
    ).toEqual(["A", "B", "C"])
  })
})

describe("seasonOf", () => {
  it("changes season on the day one starts", () => {
    expect(seasonOf({ month: 2, day: 20 }, midMonth)?.name).toBe("Hiver")
    expect(seasonOf({ month: 2, day: 21 }, midMonth)?.name).toBe("Printemps")
    expect(seasonOf({ month: 5, day: 30 }, midMonth)?.name).toBe("Été")
    expect(seasonOf({ month: 11, day: 1 }, midMonth)?.name).toBe("Hiver")
  })

  it("starts a season the day after a day the month lacks that year", () => {
    // Starts on the 29th of a month of 28 days but in leap years
    const seasons = [
      { name: "Hiver", month: 0 },
      { name: "Printemps", month: 1, day: 29 }
    ]

    expect(seasonOf({ month: 1, day: 28 }, seasons)?.name).toBe("Hiver")
    expect(seasonOf({ month: 1, day: 29 }, seasons)?.name).toBe("Printemps")
    expect(seasonOf({ month: 2, day: 1 }, seasons)?.name).toBe("Printemps")
  })

  it("is the last season to start at or before the month", () => {
    expect(seasonOf({ month: 2, day: 1 }, seasons)?.name).toBe("Printemps")
    expect(seasonOf({ month: 4, day: 1 }, seasons)?.name).toBe("Printemps")
    expect(seasonOf({ month: 10, day: 1 }, seasons)?.name).toBe("Automne")
    expect(seasonOf({ month: 11, day: 1 }, seasons)?.name).toBe("Hiver")
  })

  it("carries the last season of the year into the next", () => {
    expect(seasonOf({ month: 0, day: 1 }, seasons)?.name).toBe("Hiver")
    expect(seasonOf({ month: 1, day: 1 }, seasons)?.name).toBe("Hiver")
  })

  it("is the only season all year round, and none without seasons", () => {
    expect(seasonOf({ month: 0, day: 1 }, [{ name: "Saison", month: 3 }])?.name).toBe("Saison")
    expect(seasonOf({ month: 0, day: 1 }, [])).toBeUndefined()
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

  it("includes the month the next season starts in, unless it starts on day 1", () => {
    expect(seasonMonths(midMonth[0]!, midMonth, 12)).toEqual([2, 3, 4, 5])
    expect(seasonMonths(midMonth[2]!, midMonth, 12)).toEqual([8, 9, 10])
    expect(seasonMonths(midMonth[3]!, midMonth, 12)).toEqual([11, 0, 1, 2])
  })

  it("is the start month alone when the next season starts later that month", () => {
    const seasons = [{ month: 1 }, { month: 1, day: 10 }, { month: 2 }]

    expect(seasonMonths(seasons[0]!, seasons, 3)).toEqual([1])
    expect(seasonMonths(seasons[1]!, seasons, 3)).toEqual([1])
  })

  it("comes back round to its start month when the next season starts earlier in it", () => {
    const seasons = [
      { month: 1, day: 5 },
      { month: 1, day: 20 }
    ]

    expect(seasonMonths(seasons[1]!, seasons, 3)).toEqual([1, 2, 0])
  })
})

describe("seasonEnd", () => {
  it("is the day before the next season starts", () => {
    expect(seasonEnd(midMonth[0]!, midMonth, thirtyDays)).toEqual({ month: 5, day: 20 })
  })

  it("is the last day of the month before when the next one starts on day 1", () => {
    expect(seasonEnd(midMonth[2]!, midMonth, thirtyDays)).toEqual({ month: 10, day: 30 })
    expect(
      seasonEnd({ month: 2 }, seasons, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])
    ).toEqual({ month: 4, day: 31 })
  })

  it("goes on past the end of the year", () => {
    expect(seasonEnd(midMonth[3]!, midMonth, thirtyDays)).toEqual({ month: 2, day: 20 })
    expect(seasonEnd({ month: 11 }, seasons, thirtyDays)).toEqual({ month: 1, day: 30 })
  })

  it("is the day before its own start when alone", () => {
    expect(seasonEnd({ month: 1, day: 10 }, [{ month: 1, day: 10 }], [30, 30])).toEqual({
      month: 1,
      day: 9
    })
    expect(seasonEnd({ month: 0 }, [{ month: 0 }], [30, 30])).toEqual({ month: 1, day: 30 })
  })

  it("leaves out days only leap years have, and blocks of extra days without days", () => {
    // The next season starts on the 30th of a month of 28 days but in leap years
    expect(seasonEnd({ month: 0 }, [{ month: 0 }, { month: 1, day: 30 }], [31, 28])).toEqual({
      month: 1,
      day: 28
    })
    // Month 1 is an empty block of extra days
    expect(seasonEnd({ month: 0 }, [{ month: 0 }, { month: 2 }], [31, 0, 30])).toEqual({
      month: 0,
      day: 31
    })
  })

  it("is unknown for a month the calendar does not have", () => {
    expect(seasonEnd({ month: 0 }, [{ month: 0 }, { month: 3 }], [30, 30])).toBeUndefined()
  })
})

describe("seasonIssues", () => {
  it("accepts no seasons, or one per start day", () => {
    expect(seasonIssues(thirtyDays, [])).toEqual([])
    expect(seasonIssues(thirtyDays, seasons)).toEqual([])
    expect(seasonIssues(thirtyDays, midMonth)).toEqual([])
    expect(
      seasonIssues(thirtyDays, [{ month: 3 }, { month: 3, day: 2 }, { month: 3, day: 30 }])
    ).toEqual([])
  })

  it("rejects a missing month and a start day used twice (day 1 when missing)", () => {
    expect(seasonIssues(thirtyDays, [{ month: 12 }])).toEqual([
      { code: "unknown_month", season: 0 }
    ])
    expect(seasonIssues(thirtyDays, [{ month: 3 }, { month: 1 }, { month: 3, day: 1 }])).toEqual([
      { code: "same_day", season: 2 }
    ])
    expect(
      seasonIssues(thirtyDays, [
        { month: 3, day: 9 },
        { month: 3, day: 9 }
      ])
    ).toEqual([{ code: "same_day", season: 1 }])
  })

  it("rejects a day past the longest its month gets", () => {
    expect(seasonIssues([31, 29], [{ month: 1, day: 29 }])).toEqual([])
    expect(seasonIssues([31, 29], [{ month: 1, day: 30 }])).toEqual([
      { code: "day_out_of_month", season: 0 }
    ])
  })

  it("accepts day 1 of a block of extra days without days", () => {
    expect(seasonIssues([30, 0], [{ month: 1 }])).toEqual([])
    expect(seasonIssues([30, 0], [{ month: 1, day: 2 }])).toEqual([
      { code: "day_out_of_month", season: 0 }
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

  it("keeps the start day when the first month stays", () => {
    // Month 0 deleted
    const moved = moveSeasons(
      midMonth,
      (oldIndex) => (oldIndex === 0 ? undefined : oldIndex - 1),
      12
    )

    expect(moved).toEqual([
      { name: "Printemps", month: 1, day: 21 },
      { name: "Été", month: 4, day: 21 },
      { name: "Automne", month: 7, day: 21 },
      { name: "Hiver", month: 10 }
    ])
  })

  it("starts on day 1 of the next month left when its first is deleted", () => {
    // Month 2 deleted: Printemps starts on day 1 of month 3, which becomes 2
    const moved = moveSeasons(
      midMonth,
      (oldIndex) => (oldIndex === 2 ? undefined : oldIndex < 2 ? oldIndex : oldIndex - 1),
      12
    )

    expect(moved[0]).toEqual({ name: "Printemps", month: 2 })
    expect(moved.at(-1)).toEqual({ name: "Hiver", month: 10 })
  })

  it("can start in the month the next season starts in, before that season", () => {
    // Months 2 to 4 deleted: Printemps keeps days 1 to 20 of month 5, where Été starts
    const moved = moveSeasons(
      midMonth,
      (oldIndex) => (oldIndex < 2 ? oldIndex : oldIndex > 4 ? oldIndex - 3 : undefined),
      12
    )

    expect(moved.slice(0, 2)).toEqual([
      { name: "Printemps", month: 2 },
      { name: "Été", month: 2, day: 21 }
    ])
  })

  it("drops a season that only had days in its first month", () => {
    // Month 1 deleted: A only had days 1 to 9 of it; B goes on into month 2, up to day 4
    const moved = moveSeasons(
      [
        { name: "A", month: 1 },
        { name: "B", month: 1, day: 10 },
        { name: "C", month: 2, day: 5 }
      ],
      (oldIndex) => [0, undefined, 1][oldIndex],
      3
    )

    expect(moved).toEqual([
      { name: "B", month: 1 },
      { name: "C", month: 1, day: 5 }
    ])
  })

  it("drops every season when no month is left", () => {
    expect(moveSeasons(seasons, () => undefined, 12)).toEqual([])
  })
})
