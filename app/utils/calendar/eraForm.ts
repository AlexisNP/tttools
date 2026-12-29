import { toRaw } from "vue"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { isYearInRange, type RPGDate } from "@@/models/Date"
import type { LeapRule } from "@@/models/LeapRule"
import {
  ERA_ACRONYM_MAX,
  ERA_MAX,
  dayAfterEra,
  eraCalendar,
  eraIssues,
  eraSchema,
  sortEras,
  type Era,
  type EraIssue
} from "@@/models/Era"

/**
 * An era's date as the calendar forms edit it. It points to its month object rather than an
 * index, so it follows the month when months are moved. Day and year are typed in freely
 * (numeric strings included) and checked by `isValidFormEra`.
 */
export interface FormEraDate {
  day: number
  month: CalendarMonth
  /** The plain year, without eras */
  year: number
}

/** An era as the calendar forms edit it (see `Era`) */
export interface FormEra {
  name: string
  acronym: string
  start: FormEraDate
  end?: FormEraDate
  resetYears: boolean
  endsYear: boolean
}

const sameMonth = (a: CalendarMonth, b: CalendarMonth) => toRaw(a) === toRaw(b)

/** Index of a date's month in `months` (-1 once the month is removed) */
export function eraMonthIndex(date: FormEraDate, months: CalendarMonth[]): number {
  return months.findIndex((month) => sameMonth(month, date.month))
}

/** A form date with its month as an index in `months` (-1 once removed) */
export function formEraDate(date: FormEraDate, months: CalendarMonth[]): RPGDate {
  return {
    day: Number(date.day),
    month: eraMonthIndex(date, months),
    year: Number(date.year)
  }
}

function toFormDate(date: RPGDate, months: CalendarMonth[]): FormEraDate | undefined {
  const month = months[Number(date.month)]
  return month ? { day: Number(date.day), month, year: Number(date.year) } : undefined
}

/** Stored eras (months by index in `months`, in calendar order) as the forms edit them */
export function toFormEras(eras: Era[], months: CalendarMonth[]): FormEra[] {
  return sortEras(eras).flatMap((era) => {
    const start = toFormDate(era.start, months)
    const end = era.end ? toFormDate(era.end, months) : undefined
    if (!start || (era.end && !end)) return []
    return [
      {
        name: era.name,
        acronym: era.acronym,
        start,
        ...(end ? { end } : {}),
        resetYears: era.resetYears,
        endsYear: era.endsYear
      }
    ]
  })
}

/**
 * The forms' eras with months by index, in the forms' order (issues point to them). A removed
 * month becomes one past the last, which `eraIssues` reports as unknown.
 */
function asEras(eras: FormEra[], months: CalendarMonth[]): Era[] {
  const date = (formDate: FormEraDate): RPGDate => {
    const stored = formEraDate(formDate, months)
    return stored.month < 0 ? { ...stored, month: months.length } : stored
  }
  return eras.map((era) => ({
    name: era.name.trim(),
    acronym: era.acronym.trim(),
    start: date(era.start),
    ...(era.end ? { end: date(era.end) } : {}),
    resetYears: era.resetYears,
    // Only with an end, as the API wants
    endsYear: era.endsYear && !!era.end
  }))
}

/**
 * The forms' eras as stored: months by index in `months` (in calendar order), trimmed names
 * and acronyms, in the order they start
 */
export function toEras(eras: FormEra[], months: CalendarMonth[]): Era[] {
  return sortEras(asEras(eras, months))
}

const isWholeNumber = (value: unknown) =>
  String(value).trim() !== "" && Number.isInteger(Number(value))

const isValidFormDate = (date: FormEraDate) =>
  isWholeNumber(date.day) &&
  Number(date.day) >= 1 &&
  isWholeNumber(date.year) &&
  isYearInRange(date.year)

/**
 * Whether an era's own fields can be saved: a name of 1 to 64 characters, an acronym of 1 to 8,
 * whole days, and whole years in range
 */
export function isValidFormEra(era: FormEra): boolean {
  return (
    eraSchema.shape.name.safeParse(era.name).success &&
    eraSchema.shape.acronym.safeParse(era.acronym).success &&
    isValidFormDate(era.start) &&
    (!era.end || isValidFormDate(era.end))
  )
}

/**
 * Problems with the forms' eras against the forms' months and leap rules (by index), see
 * `eraIssues`. Eras by their index in the forms' list.
 */
export function formEraIssues(
  eras: FormEra[],
  months: CalendarMonth[],
  leapRules: LeapRule[] = []
): EraIssue[] {
  return eraIssues(asEras(eras, months), eraCalendar(months, leapRules))
}

/**
 * Whether the forms' eras can be saved, against the forms' months and leap rules (by index):
 * at most 50, each well filled in, on days that exist, without overlapping
 */
export function areValidFormEras(
  eras: FormEra[],
  months: CalendarMonth[],
  leapRules: LeapRule[] = []
): boolean {
  if (eras.length > ERA_MAX || !eras.every(isValidFormEra)) return false
  return formEraIssues(eras, months, leapRules).length === 0
}

/** Names of the removed months that hold an era's start or end */
export function removedEraMonths(eras: FormEra[], months: CalendarMonth[]): string[] {
  const removed = eras
    .flatMap((era) => (era.end ? [era.start, era.end] : [era.start]))
    .filter((date) => eraMonthIndex(date, months) < 0)
    .map((date) => date.month.name)
  return [...new Set(removed)]
}

/**
 * Where a new era starts: the day after the last era ends (the next year's first day if it
 * ends its year early), else the first day of `year`. After an era still going on, the first
 * day of the year after its start: that era then needs an end.
 */
export function newEraStart(
  eras: FormEra[],
  months: CalendarMonth[],
  leapRules: LeapRule[],
  year: number
): FormEraDate | undefined {
  const calendar = eraCalendar(months, leapRules)
  const firstDayOf = (inYear: number): FormEraDate | undefined => {
    const month = months.findIndex((_, index) => calendar.monthDays(index, inYear) > 0)
    return month < 0 ? undefined : { day: 1, month: months[month]!, year: inYear }
  }

  const last = sortEras(asEras(eras, months)).at(-1)
  if (!last) return firstDayOf(Number(year) || 0)
  if (!last.end) return firstDayOf(last.start.year + 1)

  const after = dayAfterEra(last.end, last.endsYear, calendar)
  return after ? toFormDate(after, months) : undefined
}

/**
 * An acronym for an era's name: the initials of its capitalised words ("Âge des Lunes" → "AL"),
 * of every word when none is, without accents, at most 8 letters
 */
export function eraAcronym(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const capitalised = words.filter((word) => /^\p{Lu}/u.test(word))
  return (capitalised.length ? capitalised : words)
    .map((word) => Array.from(word)[0]!)
    .join("")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .slice(0, ERA_ACRONYM_MAX)
}
