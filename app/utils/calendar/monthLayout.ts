/**
 * Month view layout: splits the month into rows of `columns` days, cuts each event into one
 * segment per row it touches, and stacks the segments of a row into lanes.
 *
 * Days are numbered 1…daysInMonth. An event is given as the first and last day it covers,
 * relative to the month: values below 1 or above daysInMonth mean it starts before or ends
 * after the month, and get clipped.
 *
 * With weeks, the first row starts with `offset` blank cells (the weekday of day 1), so each
 * column is one weekday. Without weeks the offset is 0.
 */

export interface MonthLayoutItem<T> {
  item: T
  firstDay: number
  lastDay: number
}

export interface MonthSegment<T> {
  item: T
  row: number
  /** 0-based column of the segment's first day within its row */
  column: number
  /** Number of days (columns) the segment covers */
  span: number
  /** The event really starts / ends on this segment (not cut by the month or a row) */
  startsHere: boolean
  endsHere: boolean
  /** 0-based lane (vertical slot) within the row */
  lane: number
}

/** A day number, or null for a blank cell before day 1 */
export type MonthCell = number | null

/**
 * Day numbers of each row: [[1…10], [11…20], …]. The first row starts with `offset` blank
 * cells (less than `columns`); the last row is shorter when the month ends before it does.
 */
export function monthRows(daysInMonth: number, columns: number, offset = 0): MonthCell[][] {
  const cells: MonthCell[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
  ]
  const rows: MonthCell[][] = []
  for (let start = 0; start < cells.length; start += columns) {
    rows.push(cells.slice(start, start + columns))
  }
  return rows
}

/**
 * Segments of every item, row by row, with lanes assigned. Items keep their given order as a
 * tie-breaker, so pass them chronologically for stable lanes.
 */
export function layoutMonth<T>(
  items: MonthLayoutItem<T>[],
  daysInMonth: number,
  columns: number,
  offset = 0
): MonthSegment<T>[][] {
  return monthRows(daysInMonth, columns, offset).map((cells, row) => {
    const days = cells.filter((day) => day !== null)
    const rowFirst = days[0]!
    const rowLast = days[days.length - 1]!
    // Column of the row's first day: after the blank cells in the first row
    const firstColumn = cells.length - days.length

    const segments = items
      .map((entry, order) => ({ entry, order }))
      .filter(({ entry }) => entry.firstDay <= rowLast && entry.lastDay >= rowFirst)
      .map(({ entry, order }) => {
        const first = Math.max(entry.firstDay, rowFirst)
        const last = Math.min(entry.lastDay, rowLast)
        return {
          order,
          segment: {
            item: entry.item,
            row,
            column: firstColumn + first - rowFirst,
            span: last - first + 1,
            startsHere: entry.firstDay === first,
            endsHere: entry.lastDay === last,
            lane: 0
          }
        }
      })
      // Leftmost first, then the longest, so long bars take the top lanes
      .sort(
        (a, b) =>
          a.segment.column - b.segment.column ||
          b.segment.span - a.segment.span ||
          a.order - b.order
      )
      .map(({ segment }) => segment)

    // Greedy lanes: each segment takes the first lane free over its columns
    const laneEnds: number[] = []
    for (const segment of segments) {
      const lane = laneEnds.findIndex((end) => end < segment.column)
      segment.lane = lane === -1 ? laneEnds.length : lane
      laneEnds[segment.lane] = segment.column + segment.span - 1
    }

    return segments
  })
}

export interface RowOverflow {
  /** Lanes shown as events; the next lane, if any is hidden, holds the "+N more" buttons */
  visibleLanes: number
  /** Hidden segments per column (index = column) */
  hiddenPerColumn: number[]
}

/**
 * Fits a row's segments into `lanesThatFit` lanes. When they do not all fit, the last lane is
 * kept for "+N more" buttons, so one lane fewer shows events.
 */
export function rowOverflow<T>(
  segments: MonthSegment<T>[],
  columns: number,
  lanesThatFit: number
): RowOverflow {
  const lanesUsed = segments.reduce((max, s) => Math.max(max, s.lane + 1), 0)
  const hiddenPerColumn = Array.from({ length: columns }, () => 0)

  if (lanesUsed <= lanesThatFit) return { visibleLanes: lanesUsed, hiddenPerColumn }

  const visibleLanes = Math.max(0, lanesThatFit - 1)
  for (const segment of segments) {
    if (segment.lane < visibleLanes) continue
    for (let c = segment.column; c < segment.column + segment.span; c++) hiddenPerColumn[c]!++
  }
  return { visibleLanes, hiddenPerColumn }
}
