/**
 * Pure date arithmetic for RPG calendars, shared by the app and the server.
 *
 * A date's `month` is the month's index in the calendar sorted by `position`
 * (0 = first month of the year). Positions are numbered from 0 too, but treat them only as a
 * sort key: never use a position as a month number (older data numbered them from 1).
 *
 * "Months" include blocks of extra days (days outside the regular months): they have dates
 * like any month, but month counts ("2 months ago") skip them. Leap rules make some months
 * longer (or shorter) in some years, so a month's length, and a year's, depend on the year.
 *
 * Eras ending their year early cut that year short: the days after the era's end never happen
 * (they have no date and no weekday), and the next day is the first day of the next year.
 * Month counts ignore cuts: a month a cut removes still counts, like a month without days.
 *
 * - frame.ts: a calendar's frame (built once), month and year lengths
 * - days.ts: dates as day numbers, spans, comparisons, weekdays
 * - distances.ts: relative dates and durations ("in 3 days", "1 month"), dates moved by an
 *   amount of days, weeks, months or years
 * - repeatSteps.ts: the dates monthly and yearly repeats step through
 * - occurrences.ts: occurrences of repeated events in a period
 * - dateIssues.ts: checks of an event's dates against its calendar
 * - eventMoves.ts: an event's dates moved by an amount of days, weeks, months or years
 * - moons.ts: moon phases, day by day
 */
export * from "./frame"
export * from "./days"
export * from "./distances"
export * from "./repeatSteps"
export * from "./occurrences"
export * from "./dateIssues"
export * from "./eventMoves"
export * from "./moons"
export * from "./characterDates"
export * from "./characterAges"
