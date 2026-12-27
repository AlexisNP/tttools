import type { CalendarCharacter } from "@@/models/Characters"
import {
  characterDatesBetween,
  characterForVisitors,
  type CharacterDate
} from "#shared/utils/calendar"
import type { CalendarDisplay } from "./display"
import type { CalendarStructure } from "./structure"
import type { CalendarView } from "./view"

export interface ShownCharacterDate {
  character: CalendarCharacter
  date: CharacterDate
}

export function useCalendarCharacters({
  frame,
  isGuestPreview,
  viewBounds
}: Pick<CalendarStructure, "frame"> &
  Pick<CalendarDisplay, "isGuestPreview"> &
  Pick<CalendarView, "viewBounds">) {
  const characters = shallowRef<CalendarCharacter[]>([])

  const shownCharacters = computed<CalendarCharacter[]>(() =>
    isGuestPreview.value
      ? characters.value.flatMap((character) => characterForVisitors(character) ?? [])
      : characters.value
  )

  const currentCharacterDates = computed<ShownCharacterDate[]>(() => {
    const [from, to] = viewBounds.value
    return shownCharacters.value.flatMap((character) =>
      characterDatesBetween(character, from, to, frame.value).map((date) => ({ character, date }))
    )
  })

  return { characters, currentCharacterDates }
}

export type CalendarCharacters = ReturnType<typeof useCalendarCharacters>
