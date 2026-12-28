import type { RPGDate } from "@@/models/Date"
import type { Category } from "@@/models/Category"
import type { Moon } from "@@/models/Moon"
import { moonPhaseOn, type MoonPhase } from "#shared/utils/calendar"
import type { CalendarStructure } from "./structure"

/** A moon and its phase on a given day */
export interface MoonOnDay {
  moon: Moon
  phase: MoonPhase
}

export const characterDatesChoices = ["all", "lifespan", "none"] as const
export type CharacterDatesChoice = (typeof characterDatesChoices)[number]

export const CHARACTER_DATES_MAX = 50

/** The viewer's display options: hidden moons, characters' dates and the GM's guest preview */
export function useCalendarDisplay({
  activeCalendar,
  moons,
  categories,
  frame
}: Pick<CalendarStructure, "activeCalendar" | "moons" | "categories" | "frame">) {
  /**
   * Calendars whose moons the viewer hid on this browser, by id, most recent last. A cookie
   * rather than local storage: the server renders the month view, and has to leave the moons out
   * too, or they would flash on every visit.
   */
  const hiddenMoonsCookie = useCookie<number[]>("tttools_hidden_moons", {
    default: () => [],
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax"
  })
  /** Calendars the cookie remembers, at most: it has to stay small */
  const HIDDEN_MOONS_MAX = 100
  const hiddenMoonCalendars = computed<number[]>(() =>
    Array.isArray(hiddenMoonsCookie.value) ? hiddenMoonsCookie.value : []
  )

  /** Whether the viewer hid the moons of the calendar shown (a display option) */
  const hideMoons = computed<boolean>(
    () => !!activeCalendar.value && hiddenMoonCalendars.value.includes(activeCalendar.value.id)
  )

  /** Hides the moons of the calendar shown, or shows them again, on this browser */
  function setHideMoons(hide: boolean) {
    const id = activeCalendar.value?.id
    if (!id) return
    const others = hiddenMoonCalendars.value.filter((calendarId) => calendarId !== id)
    hiddenMoonsCookie.value = hide ? [...others, id].slice(-HIDDEN_MOONS_MAX) : others
  }

  const characterDatesCookie = useCookie<[number, CharacterDatesChoice][]>(
    "tttools_character_dates",
    { default: () => [], maxAge: 60 * 60 * 24 * 365, sameSite: "lax" }
  )
  const characterDatesByCalendar = computed<[number, CharacterDatesChoice][]>(() =>
    Array.isArray(characterDatesCookie.value)
      ? characterDatesCookie.value.filter(
          (entry) => Array.isArray(entry) && characterDatesChoices.includes(entry[1])
        )
      : []
  )

  const characterDatesChoice = computed<CharacterDatesChoice>(
    () =>
      characterDatesByCalendar.value.find(([id]) => id === activeCalendar.value?.id)?.[1] ?? "all"
  )

  function setCharacterDatesChoice(choice: CharacterDatesChoice) {
    const id = activeCalendar.value?.id
    if (!id) return
    const others = characterDatesByCalendar.value.filter(([calendarId]) => calendarId !== id)
    characterDatesCookie.value =
      choice === "all"
        ? others
        : [...others, [id, choice] as [number, CharacterDatesChoice]].slice(-CHARACTER_DATES_MAX)
  }

  /**
   * Whether the GM sees the calendar shown as visitors do: without private events, private
   * categories and private moons (a display option). For this visit only: left on, it would
   * hide the GM's own notes the next time.
   */
  const isGuestPreview = ref<boolean>(false)

  function setGuestPreview(on: boolean) {
    isGuestPreview.value = on
  }

  /** The moons the month view draws: none when hidden, the public ones in the guest preview */
  const shownMoons = computed<Moon[]>(() => {
    if (hideMoons.value) return []
    return isGuestPreview.value ? moons.value.filter((moon) => !moon.hidden) : moons.value
  })

  /** Whether the month view draws moons (see `shownMoons`) */
  const hasMoons = computed<boolean>(() => shownMoons.value.length > 0)

  /** Each moon drawn (see `shownMoons`) and its phase on `date`, in the order moons are shown */
  function getMoonPhases(date: RPGDate): MoonOnDay[] {
    return shownMoons.value.map((moon) => ({ moon, phase: moonPhaseOn(moon, date, frame.value) }))
  }

  /** The categories viewers see: private ones left out in the guest preview */
  const shownCategories = computed<Category[]>(() =>
    isGuestPreview.value
      ? categories.value.filter((category) => !category.hidden)
      : categories.value
  )

  return {
    hideMoons,
    setHideMoons,
    characterDatesChoice,
    setCharacterDatesChoice,
    isGuestPreview,
    setGuestPreview,
    shownMoons,
    hasMoons,
    getMoonPhases,
    shownCategories
  }
}

export type CalendarDisplay = ReturnType<typeof useCalendarDisplay>
