import { describe, expect, it } from "vitest"
import { inCalendarOrder, isMonthInWeek, isRegularMonth } from "@@/models/CalendarMonth"
import {
  LEAP_CYCLE_LIMIT,
  leapCycle,
  leapRuleAppliesIn,
  leapRuleIssues,
  longestMonthDays,
  monthLengthBounds,
  moveLeapRules
} from "@@/models/LeapRule"

const gregorian = [
  { month: 1, days: 1, every: 4, offset: 0 },
  { month: 1, days: -1, every: 100, offset: 0 },
  { month: 1, days: 1, every: 400, offset: 0 }
]

describe("isRegularMonth / isMonthInWeek", () => {
  it("treats months without a kind as regular months in the week", () => {
    expect(isRegularMonth({})).toBe(true)
    expect(isMonthInWeek({})).toBe(true)
    expect(isMonthInWeek({ kind: "month", inWeek: false })).toBe(true)
  })

  it("puts extra days in the week unless told otherwise", () => {
    expect(isRegularMonth({ kind: "extra" })).toBe(false)
    expect(isMonthInWeek({ kind: "extra" })).toBe(true)
    expect(isMonthInWeek({ kind: "extra", inWeek: false })).toBe(false)
  })
})

describe("leapRuleAppliesIn", () => {
  it("applies every `every` years from `offset`, before year 0 too", () => {
    const rule = { every: 4, offset: 1 }

    expect([-7, -3, 1, 5, 9].every((year) => leapRuleAppliesIn(rule, year))).toBe(true)
    expect([-4, 0, 2, 3, 4].some((year) => leapRuleAppliesIn(rule, year))).toBe(false)
  })

  it("applies every year with `every` 1", () => {
    expect(leapRuleAppliesIn({ every: 1, offset: 0 }, -12)).toBe(true)
  })
})

describe("leapCycle", () => {
  it("is the least common multiple of the rules' intervals", () => {
    expect(leapCycle([])).toBe(1)
    expect(leapCycle(gregorian)).toBe(400)
    expect(leapCycle([{ every: 4 }, { every: 6 }])).toBe(12)
  })
})

describe("monthLengthBounds", () => {
  it("is the month's length without rules", () => {
    expect(monthLengthBounds(30, [])).toEqual([30, 30])
  })

  it("adds up the rules applying in the same year", () => {
    expect(monthLengthBounds(28, gregorian)).toEqual([28, 29])
    // Years 0, 12, 24…: +1 and +2 together
    expect(
      monthLengthBounds(0, [
        { days: 1, every: 4, offset: 0 },
        { days: 2, every: 6, offset: 0 }
      ])
    ).toEqual([0, 3])
  })

  it("knows rules that never apply together", () => {
    // Odd and even years: never both, so the month never loses 2 days
    expect(
      monthLengthBounds(1, [
        { days: -1, every: 2, offset: 0 },
        { days: -1, every: 2, offset: 1 }
      ])
    ).toEqual([0, 0])
  })

  it("assumes all rules may apply together past the cycle limit", () => {
    const rules = [
      { days: -1, every: 9973, offset: 0 },
      { days: 2, every: 9967, offset: 0 },
      { days: -1, every: 9949, offset: 5 }
    ]
    expect(leapCycle(rules)).toBeGreaterThan(LEAP_CYCLE_LIMIT)

    expect(monthLengthBounds(10, rules)).toEqual([8, 12])
  })
})

describe("leapRuleIssues", () => {
  const months = [{ days: 30 }, { days: 28 }, { days: 0, kind: "extra" as const }]

  it("finds nothing wrong with sound rules", () => {
    expect(leapRuleIssues(months, [])).toEqual([])
    expect(
      leapRuleIssues(months, [...gregorian, { month: 2, days: 1, every: 4, offset: 0 }])
    ).toEqual([])
  })

  it("points to rules on missing months", () => {
    expect(
      leapRuleIssues(months, [
        { month: 1, days: 1, every: 4, offset: 0 },
        { month: 3, days: 1, every: 4, offset: 0 }
      ])
    ).toEqual([{ code: "unknown_month", rule: 1 }])
  })

  it("points to months left too short in some years", () => {
    expect(
      leapRuleIssues(months, [
        { month: 0, days: -30, every: 2, offset: 0 },
        { month: 1, days: -27, every: 3, offset: 0 },
        { month: 2, days: -1, every: 4, offset: 0 }
      ])
    ).toEqual([
      { code: "month_too_short", month: 0 },
      { code: "month_too_short", month: 2 }
    ])
  })

  it("lets an extra-day block reach 0 but not a regular month", () => {
    expect(
      leapRuleIssues(
        [{ days: 12 }, { days: 1, kind: "extra" }],
        [
          { month: 0, days: -11, every: 2, offset: 0 },
          { month: 1, days: -1, every: 2, offset: 0 }
        ]
      )
    ).toEqual([])
  })
})

describe("moveLeapRules", () => {
  it("moves each rule with its month, and drops the rules of deleted months", () => {
    // Month 0 deleted, months 1 and 2 swapped
    const moved = moveLeapRules(
      [
        { month: 0, days: 1, every: 4, offset: 0 },
        { month: 1, days: 2, every: 4, offset: 0 },
        { month: 2, days: 3, every: 4, offset: 0 }
      ],
      (oldIndex) => [undefined, 1, 0][oldIndex]
    )

    expect(moved).toEqual([
      { month: 1, days: 2, every: 4, offset: 0 },
      { month: 0, days: 3, every: 4, offset: 0 }
    ])
  })
})

describe("inCalendarOrder", () => {
  it("orders months by position, else as listed", () => {
    expect(
      inCalendarOrder([
        { name: "b", position: 5 },
        { name: "a", position: 1 }
      ]).map((m) => m.name)
    ).toEqual(["a", "b"])
    const unpositioned: { name: string; position?: number }[] = [{ name: "a" }, { name: "b" }]
    expect(inCalendarOrder(unpositioned).map((m) => m.name)).toEqual(["a", "b"])
  })
})

describe("longestMonthDays", () => {
  it("is each month's length with the leap days its rules add at most", () => {
    const months = [{ days: 31 }, { days: 28 }, { days: 0 }, { days: 30 }]
    const rules = [
      { month: 1, days: 1, every: 4, offset: 0 },
      { month: 1, days: -1, every: 100, offset: 0 },
      { month: 2, days: 2, every: 4, offset: 1 },
      { month: 3, days: -1, every: 2, offset: 0 }
    ]

    expect(longestMonthDays(months, rules)).toEqual([31, 29, 2, 30])
  })
})
