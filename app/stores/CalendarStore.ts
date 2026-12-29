import { defineStore } from "pinia"
import { useCalendarStructure } from "./calendar/structure"
import { useCalendarEras } from "./calendar/eras"
import { useCalendarSeasons } from "./calendar/seasons"
import { useCalendarDisplay } from "./calendar/display"
import { useCalendarDates } from "./calendar/dates"
import { useCalendarView } from "./calendar/view"
import { useCalendarEvents } from "./calendar/events"
import { useCalendarCharacters } from "./calendar/characters"
import { useCalendarCharacterAges } from "./calendar/characterAges"
import { useCalendarEventEditing } from "./calendar/eventEditing"
import { useCalendarModeration } from "./calendar/moderation"
import { useCalendarDialogs } from "./calendar/dialogs"
import type { Calendar } from "@@/models/CalendarConfig"
import { sortEras } from "@@/models/Era"
import { sortSeasons } from "@@/models/Season"

export {
  characterDatesChoices,
  type CharacterDatesChoice,
  type MoonOnDay
} from "./calendar/display"
export type { CalendarViewType, SidebarTab } from "./calendar/view"
export type { ShownCharacterDate } from "./calendar/characters"

export const useCalendar = defineStore("calendar", () => {
  const structure = useCalendarStructure()
  const eras = useCalendarEras(structure)
  const seasons = useCalendarSeasons(structure)
  const display = useCalendarDisplay(structure)
  const dates = useCalendarDates({ ...structure, ...eras })
  // The events and the dialogs read the viewed month, year and bounds, and `setActiveCalendar`
  // places the view: kept out of what the store returns
  const { placeView, currentMonth, currentYear, viewBounds, ...view } = useCalendarView({
    ...structure,
    ...eras,
    ...seasons,
    ...dates
  })
  const events = useCalendarEvents({ ...structure, ...display, ...dates, ...view, viewBounds })
  const characters = useCalendarCharacters({
    ...structure,
    ...display,
    ...dates,
    ...events,
    viewBounds
  })
  const characterAges = useCalendarCharacterAges({ ...structure, ...characters })
  const eventEditing = useCalendarEventEditing({ ...structure, ...events })
  const moderation = useCalendarModeration({ ...structure, ...events })
  const dialogs = useCalendarDialogs({
    ...view,
    currentMonth,
    currentYear,
    frame: structure.frame,
    lastActiveEvent: eventEditing.lastActiveEvent
  })

  function loadCalendar(calendarData: Calendar, datesOnly: boolean) {
    if (!calendarData.id) return

    // Another calendar: the guest preview was for the last one (the same one is only reloaded)
    const isAnotherCalendar = structure.activeCalendar.value?.id !== calendarData.id
    if (isAnotherCalendar) {
      display.isGuestPreview.value = false
      view.sidebarTab.value = "date"
    }

    structure.activeCalendar.value = {
      id: calendarData.id,
      shortId: calendarData.shortId,
      name: calendarData.name,
      isPublic:
        calendarData.state === "published" &&
        calendarData.world?.state === "published" &&
        !calendarData.moderation?.hiddenAt &&
        !calendarData.world.moderation?.hiddenAt,
      listOnExplore: calendarData.listOnExplore ?? false,
      today: calendarData.today,
      gmId: calendarData.world?.gmId,
      authorName: calendarData.world?.authorName,
      worldId: calendarData.world?.id,
      worldName: calendarData.world?.name,
      hasCharacters: Boolean(calendarData.world?.characterNb?.[0]?.count),
      moderation: calendarData.moderation ?? null,
      worldModeration: calendarData.world?.moderation ?? null,
      datesOnly
    }

    structure.setReadStatus(structure.activeCalendar.value.gmId!)

    structure.months.value = calendarData.months
    structure.leapRules.value = calendarData.leapRules ?? []
    // Missing in older data: no seasons
    structure.seasons.value = sortSeasons(calendarData.seasons ?? [])
    // Missing in older data: no eras
    structure.eras.value = sortEras(calendarData.eras ?? [])
    // Missing when the calendar was loaded without them: no moons
    structure.moons.value = calendarData.moons ?? []
    // Missing in older data: no weeks
    structure.weekdays.value = calendarData.weekdays ?? []
    structure.weekStart.value = calendarData.weekStart ?? 0

    placeView(isAnotherCalendar)

    events.baseEvents.value = calendarData.events
    characters.characters.value = calendarData.characters ?? []
    characters.mentionedCharacters.value = calendarData.mentionedCharacters ?? []
    structure.categories.value = calendarData.categories
  }

  function setActiveCalendar(calendar: Calendar) {
    loadCalendar(calendar, false)
  }

  function setDatesCalendar(calendar: Calendar) {
    loadCalendar({ ...calendar, events: [], categories: [] }, true)
  }

  return {
    ...structure,
    ...eras,
    ...seasons,
    ...display,
    ...dates,
    ...view,
    ...events,
    ...characters,
    ...characterAges,
    ...eventEditing,
    ...moderation,
    ...dialogs,
    setActiveCalendar,
    setDatesCalendar
  }
})
