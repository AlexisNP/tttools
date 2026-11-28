/**
 * Month view layout: splits the month into rows of `columns` days, cuts each event into one
 * segment per row it touches, and stacks the segments of a row into lanes.
 *
 * Days are numbered 1…daysInMonth. An event is given as the first and last day it covers,
 * relative to the month: values below 1 or above daysInMonth mean it starts before or ends
 * after the month, and get clipped.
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

/** Day numbers of each row: [[1…10], [11…20], …] */
export function monthRows(daysInMonth: number, columns: number): number[][] {
  const rows: number[][] = []
  for (let first = 1; first <= daysInMonth; first += columns) {
    rows.push(
      Array.from({ length: Math.min(columns, daysInMonth - first + 1) }, (_, i) => first + i)
    )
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
  columns: number
): MonthSegment<T>[][] {
  return monthRows(daysInMonth, columns).map((days, row) => {
    const rowFirst = days[0]!
    const rowLast = days[days.length - 1]!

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
            column: first - rowFirst,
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
