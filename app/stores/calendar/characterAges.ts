import { useStorage } from "@vueuse/core"
import type { CalendarCharacter } from "@@/models/Characters"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { RPGDate } from "@@/models/Date"
import { characterAgeOn, characterAgesDuring, type CharacterAge } from "#shared/utils/calendar"
import type { CalendarCharacters } from "./characters"
import type { CalendarStructure } from "./structure"

export function useCalendarCharacterAges({
  activeCalendar,
  frame,
  visibleCharacters
}: Pick<CalendarStructure, "activeCalendar" | "frame"> &
  Pick<CalendarCharacters, "visibleCharacters">) {
  const { $i18n } = useNuxtApp()

  const storedPins = useStorage<Record<string, number[]>>("tttools_pinned_characters", {})
  const storedHiddenAges = useStorage<number[]>("tttools_hidden_event_ages", [])

  const pinsByCalendar = computed<[string, number[]][]>(() =>
    Object.entries(storedPins.value ?? {}).filter(([, ids]) => Array.isArray(ids))
  )
  const pinnedIds = computed<Set<number>>(() => {
    const id = String(activeCalendar.value?.id)
    return new Set(pinsByCalendar.value.find(([calendarId]) => calendarId === id)?.[1])
  })

  function isCharacterPinned(id: number): boolean {
    return pinnedIds.value.has(id)
  }

  function toggleCharacterPin(id: number) {
    const calendarId = activeCalendar.value?.id
    if (!calendarId) return
    const others = [...pinnedIds.value].filter((pinned) => pinned !== id)
    const ids = isCharacterPinned(id) ? others : [...others, id]
    const { [calendarId]: _, ...rest } = Object.fromEntries(pinsByCalendar.value)
    storedPins.value = ids.length ? { ...rest, [calendarId]: ids } : rest
  }

  const charactersByName = computed<CalendarCharacter[]>(() =>
    sortCharacters(
      visibleCharacters.value.filter(({ birth }) => birth),
      "name",
      $i18n.locale.value
    )
  )
  const pinnedCharacters = computed<CalendarCharacter[]>(() =>
    charactersByName.value.filter(({ id }) => isCharacterPinned(id))
  )
  const charactersWithAge = computed<CalendarCharacter[]>(() => [
    ...pinnedCharacters.value,
    ...charactersByName.value.filter(({ id }) => !isCharacterPinned(id))
  ])
  const hasCharacterAges = computed<boolean>(() => charactersByName.value.length > 0)

  function getCharacterAge(character: CalendarCharacter, date: RPGDate): CharacterAge | null {
    return characterAgeOn(character, date, frame.value)
  }

  function getCharacterAgesDuring(
    character: CalendarCharacter,
    { startDate, endDate }: Pick<CalendarEvent, "startDate" | "endDate">
  ): CharacterAge[] {
    return characterAgesDuring(character, startDate, endDate, frame.value)
  }

  const hiddenAgesCalendars = computed<number[]>(() =>
    Array.isArray(storedHiddenAges.value) ? storedHiddenAges.value : []
  )
  const showEventAges = computed<boolean>(
    () => !activeCalendar.value || !hiddenAgesCalendars.value.includes(activeCalendar.value.id)
  )

  function setShowEventAges(show: boolean) {
    const id = activeCalendar.value?.id
    if (!id) return
    const others = hiddenAgesCalendars.value.filter((calendarId) => calendarId !== id)
    storedHiddenAges.value = show ? others : [...others, id]
  }

  return {
    pinnedCharacters,
    charactersWithAge,
    hasCharacterAges,
    isCharacterPinned,
    toggleCharacterPin,
    getCharacterAge,
    getCharacterAgesDuring,
    showEventAges,
    setShowEventAges
  }
}
