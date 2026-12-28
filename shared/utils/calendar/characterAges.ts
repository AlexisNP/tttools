import type { CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import { compareEraDates } from "@@/models/Era"
import { isCalendarDate } from "./dateIssues"
import type { CalendarFrame } from "./frame"

type Life = Pick<CalendarCharacter, "birth" | "death">

export interface CharacterAge {
  state: "unborn" | "birthYear" | "alive" | "deathYear" | "dead"
  years: number[]
}

export function wholeYears(from: RPGDate, to: RPGDate): number {
  const isBeforeBirthday = to.month - from.month || to.day - from.day
  return to.year - from.year - (isBeforeBirthday < 0 ? 1 : 0)
}

export function characterAgeOn(
  { birth, death }: Life,
  date: RPGDate,
  frame: CalendarFrame
): CharacterAge | null {
  if (!birth) return null
  const hasDay = (day: RPGDate) => isCalendarDate(day, frame)
  const yearsAt = (end: RPGDate, isExact: boolean): number[] => {
    if (isExact && hasDay(birth)) return [Math.max(0, wholeYears(birth, end))]
    const most = Math.max(0, end.year - birth.year)
    return most ? [most - 1, most] : [0]
  }

  if (hasDay(birth) ? compareEraDates(date, birth) < 0 : date.year < birth.year) {
    return { state: "unborn", years: [] }
  }
  if (death) {
    const isExact = hasDay(death)
    if (isExact ? compareEraDates(date, death) >= 0 : date.year > death.year) {
      return { state: "dead", years: yearsAt(death, isExact) }
    }
    if (!isExact && date.year === death.year) {
      return { state: "deathYear", years: yearsAt(death, false) }
    }
  }
  if (!hasDay(birth) && date.year === birth.year) return { state: "birthYear", years: [0] }
  return { state: "alive", years: yearsAt(date, true) }
}

export function characterAgesDuring(
  life: Life,
  start: RPGDate,
  end: RPGDate | null | undefined,
  frame: CalendarFrame
): CharacterAge[] {
  const first = characterAgeOn(life, start, frame)
  if (!first) return []
  const last = end ? characterAgeOn(life, end, frame)! : first
  const hasChanged = first.state !== last.state || first.years.join() !== last.years.join()
  return hasChanged ? [first, last] : [first]
}
