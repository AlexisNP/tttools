import type { CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import {
  characterDatesBetween,
  characterForVisitors,
  isCalendarDate,
  nearestCharacterDateOutside,
  type CharacterDate
} from "#shared/utils/calendar"
import type { CalendarDates } from "./dates"
import type { CalendarDisplay } from "./display"
import type { CalendarEvents } from "./events"
import type { CalendarStructure } from "./structure"
import type { CalendarView } from "./view"

export interface ShownCharacterDate {
  character: CalendarCharacter
  date: CharacterDate
}

export function useCalendarCharacters({
  frame,
  isReadOnly,
  isGuestPreview,
  characterDatesChoice,
  convertDateToDays,
  findEventOutsideView,
  viewBounds
}: Pick<CalendarStructure, "frame" | "isReadOnly"> &
  Pick<CalendarDisplay, "isGuestPreview" | "characterDatesChoice"> &
  Pick<CalendarDates, "convertDateToDays"> &
  Pick<CalendarEvents, "findEventOutsideView"> &
  Pick<CalendarView, "viewBounds">) {
  const characters = shallowRef<CalendarCharacter[]>([])
  const mentionedCharacters = shallowRef<CalendarCharacter[]>([])

  const hasCharacterDates = computed<boolean>(() =>
    characters.value.some(({ birth, death }) =>
      [birth, death].some((date) => date && isCalendarDate(date, frame.value))
    )
  )

  const seenByViewer = (list: CalendarCharacter[]): CalendarCharacter[] =>
    isGuestPreview.value ? list.flatMap((character) => characterForVisitors(character) ?? []) : list

  const visibleCharacters = computed<CalendarCharacter[]>(() => seenByViewer(characters.value))

  const mentionable = computed<Map<string, CalendarCharacter>>(
    () =>
      new Map(
        [...seenByViewer(mentionedCharacters.value), ...visibleCharacters.value].map(
          (character) => [character.shortId, character]
        )
      )
  )

  function findMentioned(shortId: string): CalendarCharacter | undefined {
    return mentionable.value.get(shortId)
  }

  function addMentionedCharacters(found: CalendarCharacter[]) {
    const ids = new Set(found.map(({ shortId }) => shortId))
    mentionedCharacters.value = [
      ...mentionedCharacters.value.filter(({ shortId }) => !ids.has(shortId)),
      ...found
    ]
  }

  function characterLink({ id, shortId }: Pick<CalendarCharacter, "id" | "shortId">): string {
    return isReadOnly.value ? characterPath(shortId) : `/my/characters/${id}`
  }

  const shownCharacters = computed<CalendarCharacter[]>(() =>
    characterDatesChoice.value === "none" ? [] : visibleCharacters.value
  )

  const currentCharacterDates = computed<ShownCharacterDate[]>(() => {
    const [from, to] = viewBounds.value
    return shownCharacters.value.flatMap((character) =>
      characterDatesBetween(character, from, to, frame.value)
        .filter(({ kind }) => characterDatesChoice.value === "all" || kind !== "birthday")
        .map((date) => ({ character, date }))
    )
  })

  const daysWithBirthsOrDeaths = computed<Set<number>>(
    () =>
      new Set(
        currentCharacterDates.value
          .filter(({ date }) => date.kind !== "birthday")
          .map(({ date }) => convertDateToDays(date.date))
      )
  )

  function hasBirthOrDeathOn(date: RPGDate): boolean {
    return daysWithBirthsOrDeaths.value.has(convertDateToDays(date))
  }

  function findDateOutsideView(direction: "next" | "prev"): RPGDate | null {
    const [from, to] = viewBounds.value
    const event = findEventOutsideView(direction)?.targetDate ?? null
    const character = nearestCharacterDateOutside(
      shownCharacters.value,
      from,
      to,
      direction,
      frame.value
    )
    if (!event || !character) return event ?? character
    const isEventFirst = convertDateToDays(event) < convertDateToDays(character)
    return isEventFirst === (direction === "next") ? event : character
  }

  return {
    characters,
    mentionedCharacters,
    findMentioned,
    addMentionedCharacters,
    characterLink,
    visibleCharacters,
    hasCharacterDates,
    currentCharacterDates,
    hasBirthOrDeathOn,
    findDateOutsideView
  }
}

export type CalendarCharacters = ReturnType<typeof useCalendarCharacters>
