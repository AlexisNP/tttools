import { z } from "zod"

/**
 * "month": a regular month. "extra": days outside the months (festivals, intercalary days):
 * monthly repeats and month counts ("2 months ago") skip them.
 */
export const calendarMonthKinds = ["month", "extra"] as const
export type CalendarMonthKind = (typeof calendarMonthKinds)[number]

export interface CalendarMonth {
  id?: number
  days: number
  name: string
  position: number
  /** Missing means a regular month */
  kind?: CalendarMonthKind
  /**
   * Extra days only: false when they fall outside the week (they have no weekday, and the
   * week carries on after them). Missing means true; regular months are always in the week.
   */
  inWeek?: boolean
}

/** Fewest days in a regular month, and most in a block of extra days (leap days aside) */
export const MONTH_MIN_DAYS = 12
export const EXTRA_MAX_DAYS = MONTH_MIN_DAYS - 1

export const MONTH_MAX_DAYS = 1_000
export const MONTH_NAME_MAX = 64
export const MONTHS_MAX = 50

/** Whether a month is a regular one rather than a block of extra days */
export function isRegularMonth(month: Pick<CalendarMonth, "kind">): boolean {
  return (month.kind ?? "month") === "month"
}

/** Whether the days of a month have weekdays */
export function isMonthInWeek(month: Pick<CalendarMonth, "kind" | "inWeek">): boolean {
  return isRegularMonth(month) || month.inWeek !== false
}

/** Whether a month's length suits its kind: 12 to 1,000 days for a month, 0 to 11 extra days */
export function isValidMonthLength(month: { kind?: CalendarMonthKind; days: unknown }): boolean {
  const days = month.days
  if (typeof days !== "number" || !Number.isInteger(days)) return false
  return isRegularMonth(month)
    ? days >= MONTH_MIN_DAYS && days <= MONTH_MAX_DAYS
    : days >= 0 && days <= EXTRA_MAX_DAYS
}

/**
 * A regular month has 12 to 1,000 days and is always in the week. A block of extra days has
 * 0 to 11: an empty block only exists in the years a leap rule gives it days.
 */
export const calendarMonthSchema = z
  .object({
    /** An existing month, on updates; none for a new one */
    id: z.number().int().positive().optional().nullable(),
    name: z.string().max(MONTH_NAME_MAX),
    days: z.number().int().min(0),
    kind: z.enum(calendarMonthKinds).optional(),
    inWeek: z.boolean().optional(),
    position: z.number().int().optional().nullable(),
    calendar_id: z.number().int().optional().nullable()
  })
  .superRefine((month, context) => {
    if (isRegularMonth(month)) {
      if (month.days < MONTH_MIN_DAYS) {
        context.addIssue({
          code: "custom",
          message: `A month has at least ${MONTH_MIN_DAYS} days`,
          path: ["days"]
        })
      }
      if (month.days > MONTH_MAX_DAYS) {
        context.addIssue({
          code: "custom",
          message: `A month has at most ${MONTH_MAX_DAYS} days`,
          path: ["days"]
        })
      }
      if (month.inWeek === false) {
        context.addIssue({
          code: "custom",
          message: "Only extra days can fall outside the week",
          path: ["inWeek"]
        })
      }
    } else if (month.days > EXTRA_MAX_DAYS) {
      context.addIssue({
        code: "custom",
        message: `A block of extra days has at most ${EXTRA_MAX_DAYS} days`,
        path: ["days"]
      })
    }
  })

/**
 * Months as sent in a request, in calendar order: by position, else as listed. Positions are a
 * sort key only (see `sortMonths`).
 */
export function inCalendarOrder<T extends { position?: number | null }>(months: T[]): T[] {
  return months
    .map((month, index) => ({ month, order: month.position ?? index }))
    .sort((a, b) => a.order - b.order)
    .map(({ month }) => month)
}
