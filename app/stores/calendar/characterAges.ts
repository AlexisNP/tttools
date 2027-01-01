import { useStorage } from "@vueuse/core"
import type { CalendarCharacter } from "@@/models/Characters"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { RPGDate } from "@@/models/Date"
import { characterAgeOn, characterAgesDuring, type CharacterAge } from "#shared/utils/calendar"
import type { CalendarCharacters } from "./characters"
import { useCalendarFlag, useCalendarPreference } from "./preferences"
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

  const pins = useCalendarPreference<number[]>(
    activeCalendar,
    computed({
      get: () =>
        Object.entries(storedPins.value ?? {}).flatMap(([id, ids]): [number, number[]][] =>
          Array.isArray(ids) ? [[Number(id), ids]] : []
        ),
      set: (entries) => {
        storedPins.value = Object.fromEntries(entries)
      }
    })
  )
  const pinnedIds = computed<Set<number>>(() => new Set(pins.preference.value))

  function isCharacterPinned(id: number): boolean {
    return pinnedIds.value.has(id)
  }

  function toggleCharacterPin(id: number) {
    const others = [...pinnedIds.value].filter((pinned) => pinned !== id)
    const ids = isCharacterPinned(id) ? others : [...others, id]
    pins.setPreference(ids.length ? ids : undefined)
  }

  const charactersByName = computed<CalendarCharacter[]>(() =>
    sortCharacters(visibleCharacters.value, "name", $i18n.locale.value)
  )
  const pinnedCharacters = computed<CalendarCharacter[]>(() =>
    charactersByName.value.filter(({ id, birth }) => birth && isCharacterPinned(id))
  )
  const listedCharacters = computed<CalendarCharacter[]>(() => [
    ...pinnedCharacters.value,
    ...charactersByName.value.filter(({ id, birth }) => !birth || !isCharacterPinned(id))
  ])
  const hasCharacterAges = computed<boolean>(() =>
    visibleCharacters.value.some(({ birth }) => birth)
  )

  function getCharacterAge(character: CalendarCharacter, date: RPGDate): CharacterAge | null {
    return characterAgeOn(character, date, frame.value)
  }

  function getCharacterAgesDuring(
    character: CalendarCharacter,
    { startDate, endDate }: Pick<CalendarEvent, "startDate" | "endDate">
  ): CharacterAge[] {
    return characterAgesDuring(character, startDate, endDate, frame.value)
  }

  const { flag: hideEventAges, setFlag: setHideEventAges } = useCalendarFlag(
    activeCalendar,
    storedHiddenAges
  )
  const showEventAges = computed<boolean>(() => !hideEventAges.value)

  function setShowEventAges(show: boolean) {
    setHideEventAges(!show)
  }

  return {
    pinnedCharacters,
    listedCharacters,
    hasCharacterAges,
    isCharacterPinned,
    toggleCharacterPin,
    getCharacterAge,
    getCharacterAgesDuring,
    showEventAges,
    setShowEventAges
  }
}
