import { isYearOnly, type Character } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"

export interface CardDates {
  key: "lived" | "bornIn" | "diedIn"
  years: Record<string, number>
}

export function cardDates({ birth, death }: Pick<Character, "birth" | "death">): CardDates | null {
  if (birth && death) return { key: "lived", years: { birth: birth.year, death: death.year } }
  if (birth) return { key: "bornIn", years: { year: birth.year } }
  if (death) return { key: "diedIn", years: { year: death.year } }
  return null
}

export interface DateWriter {
  getMonthName: (month: number) => string
  formatBareDate: (date: RPGDate) => string
  formatYear: (date: RPGDate) => string
}

export function characterDate(date: RPGDate, writer: DateWriter | null): string {
  if (!writer) return String(date.year)
  return writer.getMonthName(date.month)
    ? writer.formatBareDate(date)
    : writer.formatYear({ day: 1, month: 0, year: date.year })
}

export function characterAge(
  { birth, death }: Pick<Character, "birth" | "death">,
  today: RPGDate
): number | null {
  const end = death ?? today
  if (!birth || isYearOnly(birth) || isYearOnly(end)) return null
  const isBeforeBirthday = end.month - birth.month || end.day - birth.day
  const age = end.year - birth.year - (isBeforeBirthday < 0 ? 1 : 0)
  return age < 0 ? null : age
}
