import { isPrivateCharacter, type CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import { isCalendarDate } from "./dateIssues"
import { rpgDateToDays } from "./days"
import type { CalendarFrame } from "./frame"

export interface CharacterDate {
  kind: "birth" | "birthday" | "death"
  date: RPGDate
  age?: number
}

export function characterDatesBetween(
  { birth, death }: Pick<CalendarCharacter, "birth" | "death">,
  from: RPGDate,
  to: RPGDate,
  frame: CalendarFrame
): CharacterDate[] {
  const [firstDay, lastDay] = [rpgDateToDays(from, frame), rpgDateToDays(to, frame)]
  const isShown = (date: RPGDate, latest = lastDay) => {
    if (!isCalendarDate(date, frame)) return false
    const day = rpgDateToDays(date, frame)
    return firstDay <= day && day <= latest
  }
  const dates: CharacterDate[] = []
  const hasDeathDay = Boolean(death && isCalendarDate(death, frame))

  if (birth && isCalendarDate(birth, frame)) {
    if (isShown(birth)) dates.push({ kind: "birth", date: birth })

    const latest = hasDeathDay ? Math.min(lastDay, rpgDateToDays(death!, frame)) : lastDay
    const lastYear = death && !hasDeathDay ? Math.min(to.year, death.year - 1) : to.year
    for (let year = Math.max(from.year, birth.year + 1); year <= lastYear; year++) {
      const date = { day: birth.day, month: birth.month, year }
      if (isShown(date, latest)) dates.push({ kind: "birthday", date, age: year - birth.year })
    }
  }

  if (hasDeathDay && isShown(death!)) dates.push({ kind: "death", date: death! })
  return dates
}

export function nearestCharacterDateOutside(
  characters: readonly Pick<CalendarCharacter, "birth" | "death">[],
  from: RPGDate,
  to: RPGDate,
  direction: "next" | "prev",
  frame: CalendarFrame
): RPGDate | null {
  const [firstDay, lastDay] = [rpgDateToDays(from, frame), rpgDateToDays(to, frame)]
  let nearest: { date: RPGDate; day: number } | null = null

  for (const { birth, death } of characters) {
    for (const date of [birth, death]) {
      if (!date || !isCalendarDate(date, frame)) continue
      const day = rpgDateToDays(date, frame)
      const isCloser =
        direction === "next"
          ? day > lastDay && (!nearest || day < nearest.day)
          : day < firstDay && (!nearest || day > nearest.day)
      if (isCloser) nearest = { date, day }
    }
  }
  return nearest?.date ?? null
}

export function isPrivateCharacterDate(
  character: CalendarCharacter,
  kind: CharacterDate["kind"]
): boolean {
  return (
    isPrivateCharacter(character) ||
    Boolean(kind === "death" ? character.hiddenDeath : character.hiddenBirth)
  )
}

export function characterForVisitors(character: CalendarCharacter): CalendarCharacter | null {
  if (isPrivateCharacter(character) || character.moderation?.hiddenAt) return null
  const { hiddenBirth, hiddenDeath, categories, ...shown } = character
  return {
    ...shown,
    ...(categories && { categories: categories.filter(({ secret }) => !secret) }),
    birth: hiddenBirth ? null : character.birth,
    death: hiddenDeath ? null : character.death
  }
}
