import { describe, expect, it } from "vitest"
import {
  layoutMonth,
  monthRows,
  rowOverflow,
  type MonthLayoutItem
} from "~/utils/calendar/monthLayout"

const item = (name: string, firstDay: number, lastDay = firstDay): MonthLayoutItem<string> => ({
  item: name,
  firstDay,
  lastDay
})
const brief = (rows: ReturnType<typeof layoutMonth<string>>) =>
  rows.map((row) =>
    row.map(
      (s) =>
        `${s.item}@${s.column}+${s.span}#${s.lane}${s.startsHere ? "<" : ""}${s.endsHere ? ">" : ""}`
    )
  )

describe("monthRows", () => {
  it("splits the month into rows of `columns` days, the last one shorter", () => {
    expect(monthRows(28, 10)).toEqual([
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      [21, 22, 23, 24, 25, 26, 27, 28]
    ])
    expect(monthRows(14, 7)).toHaveLength(2)
  })

  it("starts the first row with `offset` blank cells, for the weekday of day 1", () => {
    expect(monthRows(12, 7, 3)).toEqual([
      [null, null, null, 1, 2, 3, 4],
      [5, 6, 7, 8, 9, 10, 11],
      [12]
    ])
    // A month ending on the last weekday needs no extra row
    expect(monthRows(11, 7, 3)).toHaveLength(2)
    expect(monthRows(14, 7, 0)).toEqual(monthRows(14, 7))
  })
})

describe("layoutMonth", () => {
  it("keeps a single-day event in its column", () => {
    expect(brief(layoutMonth([item("a", 13)], 28, 10))).toEqual([[], ["a@2+1#0<>"], []])
  })

  it("makes a multi-day event one segment per row, cut at row ends", () => {
    // 8 → 23 over rows of 10: 8-10, 11-20, 21-23
    expect(brief(layoutMonth([item("war", 8, 23)], 28, 10))).toEqual([
      ["war@7+3#0<"],
      ["war@0+10#0"],
      ["war@0+3#0>"]
    ])
  })

  it("clips events starting before or ending after the month", () => {
    expect(brief(layoutMonth([item("winter", -5, 3)], 28, 10))[0]).toEqual(["winter@0+3#0>"])
    expect(brief(layoutMonth([item("spring", 26, 40)], 28, 10))[2]).toEqual(["spring@5+3#0<"])
  })

  it("stacks overlapping events in lanes and reuses free lanes", () => {
    const rows = layoutMonth(
      [item("long", 1, 6), item("short", 2), item("later", 8), item("other", 3, 4)],
      10,
      10
    )

    expect(brief(rows)[0]).toEqual([
      "long@0+6#0<>",
      "short@1+1#1<>",
      "other@2+2#1<>",
      "later@7+1#0<>"
    ])
  })

  it("puts the longest segment first when several start on the same day", () => {
    const rows = layoutMonth([item("short", 3), item("long", 3, 9)], 10, 10)

    expect(brief(rows)[0]).toEqual(["long@2+7#0<>", "short@2+1#1<>"])
  })

  describe("with blank cells before day 1", () => {
    // 18 days in 7-day rows, day 1 on the 4th column: rows 1-4, 5-11, 12-18
    it("puts first-row days after the blank cells, and later rows from column 0", () => {
      expect(brief(layoutMonth([item("a", 1), item("b", 4), item("c", 5)], 18, 7, 3))).toEqual([
        ["a@3+1#0<>", "b@6+1#0<>"],
        ["c@0+1#0<>"],
        []
      ])
    })

    it("cuts a multi-day event at the end of the shortened first row", () => {
      expect(brief(layoutMonth([item("war", 2, 13)], 18, 7, 3))).toEqual([
        ["war@4+3#0<"],
        ["war@0+7#0"],
        ["war@0+2#0>"]
      ])
    })

    it("clips an event starting before the month to day 1's column", () => {
      expect(brief(layoutMonth([item("winter", -5, 2)], 18, 7, 3))[0]).toEqual(["winter@3+2#0>"])
    })
  })
})

describe("rowOverflow", () => {
  const row = layoutMonth([item("a", 1, 3), item("b", 2), item("c", 2), item("d", 5)], 10, 10)[0]!

  it("shows everything when all lanes fit", () => {
    expect(rowOverflow(row, 10, 3)).toEqual({ visibleLanes: 3, hiddenPerColumn: Array(10).fill(0) })
  })

  it("keeps the last lane for '+N more' and counts hidden segments per day", () => {
    // lanes: a(0) d(0) | b(1) | c(2): with 2 lanes, lane 0 shows, lanes 1-2 are hidden on day 2
    const { visibleLanes, hiddenPerColumn } = rowOverflow(row, 10, 2)

    expect(visibleLanes).toBe(1)
    expect(hiddenPerColumn).toEqual([0, 2, 0, 0, 0, 0, 0, 0, 0, 0])
  })

  it("counts a hidden multi-day segment on every day it covers", () => {
    const stacked = layoutMonth([item("x", 1, 3), item("y", 1, 3)], 10, 10)[0]!

    expect(rowOverflow(stacked, 10, 1).hiddenPerColumn.slice(0, 4)).toEqual([2, 2, 2, 0])
  })
})
