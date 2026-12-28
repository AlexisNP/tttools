import type { CalendarCharacter } from "@@/models/Characters"
import type { CharacterAge } from "#shared/utils/calendar"
import { isCalendarDate } from "#shared/utils/calendar"

export interface CharacterAgeText {
  age: string | null
  note: string | null
}

export function useCharacterAgeText() {
  const { t } = useI18n()
  const calendar = useCalendar()
  const { frame } = storeToRefs(calendar)

  const eitherYear = (years: number[]) =>
    years.length > 1
      ? t("entity.character.ages.either", { first: years[0]!, second: years[1]! })
      : String(years[0])

  function describeDeath({ death }: CalendarCharacter, { state, years }: CharacterAge): string {
    const isExact = isCalendarDate(death!, frame.value)
    const when = state === "deathYear" ? "thisYear" : isExact ? "on" : "in"
    const last = years.at(-1)!
    return t(
      `entity.character.ages.${last ? "died" : "diedUnderOne"}.${when}`,
      { age: eitherYear(years), date: characterDate(death!, calendar) },
      last
    )
  }

  function describeAge(character: CalendarCharacter, age: CharacterAge): CharacterAgeText {
    switch (age.state) {
      case "unborn":
        return { age: null, note: t("entity.character.ages.unborn") }
      case "birthYear":
        return { age: null, note: t("entity.character.ages.bornThisYear") }
      case "dead":
      case "deathYear":
        return { age: null, note: describeDeath(character, age) }
      case "alive":
        return {
          age: age.years.at(-1) ? eitherYear(age.years) : t("entity.character.ages.underOne"),
          note: age.years.length > 1 ? t("entity.character.ages.birthYearOnly") : null
        }
    }
  }

  return { describeAge }
}
