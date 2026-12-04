import { describe, expect, it } from "vitest"
import {
  compareEraDates,
  dayAfterEra,
  eraCalendar,
  eraIssues,
  eraOf,
  eraSpans,
  eraYear,
  isRemovedDay,
  moveEras,
  plainYear,
  sortEras,
  type Era
} from "@@/models/Era"

// Jalen 30 days, Fév 28 (+1 every 4 years from year 0), Mi-hiver: a leap festival day every 4
// years from year 2
const calendar = eraCalendar(
  [{ days: 30 }, { days: 28 }, { days: 0 }],
  [
    { month: 1, days: 1, every: 4, offset: 0 },
    { month: 2, days: 1, every: 4, offset: 2 }
  ]
)

const era = (overrides: Partial<Era> & Pick<Era, "acronym" | "start">): Era => ({
  name: overrides.acronym,
  resetYears: false,
  endsYear: false,
  ...overrides
})

describe("eraCalendar", () => {
  it("gives month lengths each year, leap days included", () => {
    expect(calendar.monthCount).toBe(3)
    expect(calendar.monthDays(0, 5)).toBe(30)
    expect(calendar.monthDays(1, 4)).toBe(29)
    expect(calendar.monthDays(1, 5)).toBe(28)
    expect(calendar.monthDays(2, 2)).toBe(1)
    expect(calendar.monthDays(2, 3)).toBe(0)
  })

  it("gives 0 days to a month the calendar lacks", () => {
    expect(calendar.monthDays(3, 0)).toBe(0)
  })
})

describe("compareEraDates and sortEras", () => {
  it("orders dates by year, month, then day", () => {
    expect(compareEraDates({ day: 1, month: 0, year: 2 }, { day: 30, month: 1, year: 1 })).toBe(1)
    expect(compareEraDates({ day: 3, month: 1, year: 1 }, { day: 1, month: 2, year: 1 })).toBe(-1)
    expect(compareEraDates({ day: 3, month: 1, year: 1 }, { day: 3, month: 1, year: 1 })).toBe(0)
  })

  it("reads numeric strings from form inputs", () => {
    const typed = { day: "10", month: "0", year: "9" } as unknown as Era["start"]
    expect(compareEraDates(typed, { day: 10, month: 0, year: 10 })).toBeLessThan(0)
  })

  it("sorts eras by start", () => {
    const eras = [
      era({ acronym: "B", start: { day: 1, month: 0, year: 10 } }),
      era({ acronym: "A", start: { day: 5, month: 1, year: 2 } })
    ]
    expect(sortEras(eras).map((e) => e.acronym)).toEqual(["A", "B"])
  })
})

describe("isRemovedDay", () => {
  const eras = [
    era({
      acronym: "AL",
      start: { day: 1, month: 0, year: 0 },
      end: { day: 12, month: 0, year: 9 },
      endsYear: true
    })
  ]

  it("removes the days after an era ending its year early, that year only", () => {
    expect(isRemovedDay({ day: 13, month: 0, year: 9 }, eras)).toBe(true)
    expect(isRemovedDay({ day: 1, month: 1, year: 9 }, eras)).toBe(true)
    expect(isRemovedDay({ day: 12, month: 0, year: 9 }, eras)).toBe(false)
    expect(isRemovedDay({ day: 13, month: 0, year: 8 }, eras)).toBe(false)
    expect(isRemovedDay({ day: 1, month: 0, year: 10 }, eras)).toBe(false)
  })

  it("removes nothing when the era does not end its year", () => {
    const plain = [{ ...eras[0]!, endsYear: false }]
    expect(isRemovedDay({ day: 13, month: 0, year: 9 }, plain)).toBe(false)
  })
})

describe("dayAfterEra", () => {
  it("is the next day, in the next month at the end of one", () => {
    expect(dayAfterEra({ day: 12, month: 0, year: 5 }, false, calendar)).toEqual({
      day: 13,
      month: 0,
      year: 5
    })
    expect(dayAfterEra({ day: 30, month: 0, year: 5 }, false, calendar)).toEqual({
      day: 1,
      month: 1,
      year: 5
    })
  })

  it("passes over months without days that year, into the next year", () => {
    expect(dayAfterEra({ day: 28, month: 1, year: 2 }, false, calendar)).toEqual({
      day: 1,
      month: 2,
      year: 2
    })
    expect(dayAfterEra({ day: 28, month: 1, year: 3 }, false, calendar)).toEqual({
      day: 1,
      month: 0,
      year: 4
    })
  })

  it("is the first day of the next year when the era ends its year", () => {
    expect(dayAfterEra({ day: 12, month: 0, year: 5 }, true, calendar)).toEqual({
      day: 1,
      month: 0,
      year: 6
    })
  })
})

describe("eraSpans, eraOf and eraYear", () => {
  const kings = era({
    acronym: "AR",
    start: { day: 1, month: 1, year: 3000 },
    end: { day: 12, month: 0, year: 3209 },
    resetYears: true,
    endsYear: true
  })
  const ruin = era({
    acronym: "ER",
    start: { day: 1, month: 0, year: 3210 },
    end: { day: 30, month: 0, year: 3300 }
  })
  const dawn = era({ acronym: "AN", start: { day: 1, month: 1, year: 3400 } })
  // Listed out of order: spans come sorted, with their index in the list
  const spans = eraSpans([dawn, ruin, kings], calendar)

  it("sorts eras and keeps their index", () => {
    expect(spans.map(({ era, index }) => [era.acronym, index])).toEqual([
      ["AR", 2],
      ["ER", 1],
      ["AN", 0]
    ])
  })

  it("counts a resetting era's first, partial, year as year 1", () => {
    expect(eraYear({ day: 1, month: 1, year: 3000 }, spans)).toEqual({ year: 1, span: spans[0] })
    expect(eraYear({ day: 1, month: 0, year: 3001 }, spans).year).toBe(2)
    expect(eraYear({ day: 12, month: 0, year: 3209 }, spans).year).toBe(210)
  })

  it("carries on the count of an era ending the day before (its year, here)", () => {
    expect(eraYear({ day: 1, month: 0, year: 3210 }, spans)).toEqual({ year: 211, span: spans[1] })
  })

  it("shows plain years outside every era, and after a gap", () => {
    expect(eraYear({ day: 30, month: 0, year: 3000 }, spans)).toEqual({ year: 3000 })
    expect(eraYear({ day: 1, month: 0, year: 3350 }, spans)).toEqual({ year: 3350 })
    expect(eraYear({ day: 1, month: 0, year: 3401 }, spans)).toEqual({ year: 3401, span: spans[2] })
  })

  it("lets the last era go on without an end", () => {
    expect(eraOf({ day: 1, month: 0, year: 99_999 }, spans)?.era.acronym).toBe("AN")
  })

  it("carries on the count of an era ending the day before, mid-month", () => {
    const first = era({
      acronym: "A",
      start: { day: 1, month: 0, year: 100 },
      end: { day: 30, month: 0, year: 150 },
      resetYears: true
    })
    const second = era({ acronym: "B", start: { day: 1, month: 1, year: 150 } })
    const [, span] = eraSpans([first, second], calendar)

    expect(span!.offset).toBe(99)
    expect(eraYear({ day: 1, month: 1, year: 150 }, eraSpans([first, second], calendar)).year).toBe(
      51
    )
  })

  it("does not carry on a count across a day removed by the era before", () => {
    const first = era({
      acronym: "A",
      start: { day: 1, month: 0, year: 100 },
      end: { day: 12, month: 0, year: 150 },
      resetYears: true,
      endsYear: true
    })
    // Starts the day after the end, which that year does not have
    const second = era({ acronym: "B", start: { day: 13, month: 0, year: 150 } })
    expect(eraSpans([first, second], calendar)[1]!.offset).toBe(0)
  })
})

describe("plainYear", () => {
  it("turns an era year back into a plain year", () => {
    expect(plainYear(210, { offset: 2999 })).toBe(3209)
    expect(plainYear(3209)).toBe(3209)
  })
})

describe("eraIssues", () => {
  const first = era({
    acronym: "AL",
    start: { day: 1, month: 0, year: 0 },
    end: { day: 12, month: 0, year: 9 },
    endsYear: true
  })
  const second = era({ acronym: "AN", start: { day: 1, month: 0, year: 10 } })
  const codes = (eras: Era[]) =>
    eraIssues(eras, calendar).map(({ code, era, field }) => `${era}.${field}:${code}`)

  it("accepts no eras, and eras following each other", () => {
    expect(codes([])).toEqual([])
    expect(codes([second, first])).toEqual([])
  })

  it("checks that dates exist, leap days included", () => {
    expect(codes([era({ acronym: "A", start: { day: 1, month: 3, year: 0 } })])).toEqual([
      "0.start:unknown_month"
    ])
    expect(codes([era({ acronym: "A", start: { day: 29, month: 1, year: 4 } })])).toEqual([])
    expect(codes([era({ acronym: "A", start: { day: 29, month: 1, year: 5 } })])).toEqual([
      "0.start:day_out_of_month"
    ])
    expect(
      codes([
        era({
          acronym: "A",
          start: { day: 1, month: 0, year: 0 },
          end: { day: 1, month: 2, year: 3 }
        })
      ])
    ).toEqual(["0.end:day_out_of_month"])
  })

  it("wants the end on or after the start", () => {
    const start = { day: 5, month: 0, year: 0 }
    expect(codes([era({ acronym: "A", start, end: start })])).toEqual([])
    expect(codes([era({ acronym: "A", start, end: { day: 4, month: 0, year: 0 } })])).toEqual([
      "0.end:end_before_start"
    ])
  })

  it("refuses overlapping eras, and eras inside another", () => {
    const long = era({
      acronym: "A",
      start: { day: 1, month: 0, year: 0 },
      end: { day: 1, month: 0, year: 100 }
    })
    const inside = era({
      acronym: "B",
      start: { day: 1, month: 0, year: 10 },
      end: { day: 1, month: 0, year: 20 }
    })
    const after = era({
      acronym: "C",
      start: { day: 1, month: 0, year: 30 },
      end: { day: 1, month: 0, year: 40 }
    })
    expect(codes([long, inside, after])).toEqual(["1.start:overlap", "2.start:overlap"])
    expect(
      codes([long, { ...after, start: long.end!, end: { day: 1, month: 0, year: 120 } }])
    ).toEqual(["1.start:overlap"])
  })

  it("lets only the last era go on without an end", () => {
    expect(codes([{ ...first, end: undefined, endsYear: false }, second])).toEqual([
      "0.end:missing_end"
    ])
  })

  it("wants an end on an era ending its year early", () => {
    expect(codes([{ ...second, endsYear: true }])).toEqual(["0.endsYear:ends_year_without_end"])
  })

  it("refuses an era starting on a removed day", () => {
    const removed = era({ acronym: "B", start: { day: 1, month: 1, year: 9 } })
    expect(codes([first, removed])).toEqual(["1.start:in_removed_days"])
  })

  it("wants distinct acronyms, ignoring case and spaces", () => {
    expect(codes([first, { ...second, acronym: " al " }])).toEqual(["1.acronym:same_acronym"])
  })
})

describe("moveEras", () => {
  const eras = [
    era({
      acronym: "AL",
      start: { day: 1, month: 0, year: 0 },
      end: { day: 12, month: 2, year: 9 }
    }),
    era({ acronym: "AN", start: { day: 3, month: 1, year: 10 } })
  ]

  it("moves era dates with their months", () => {
    const swapped = moveEras(eras, (old) => [2, 1, 0][old])
    expect(swapped?.map((e) => [e.start.month, e.end?.month])).toEqual([
      [2, 0],
      [1, undefined]
    ])
    expect(swapped?.[1]).not.toHaveProperty("end")
  })

  it("gives up when a month holding an era date is deleted", () => {
    expect(moveEras(eras, (old) => (old === 2 ? undefined : old))).toBeNull()
    expect(moveEras(eras, (old) => (old === 1 ? undefined : old))).toBeNull()
  })
})
