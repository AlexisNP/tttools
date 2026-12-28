import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { Category } from "@@/models/Category"
import type { CalendarCharacter } from "@@/models/Characters"
import { rpgColors } from "@@/models/Color"
import type { RPGDate } from "@@/models/Date"
import type { TemplateLocale } from "#shared/utils/calendar/templates"
import { gregorian } from "#shared/utils/calendar/templates/gregorian"
import { seededRandom } from "#shared/utils/calendar/templates/random"

/**
 * The day the kit's calendar takes as today. Fixed, so that the server and the browser render
 * the same thing, and screenshots can be compared from one run to the next.
 */
export const KIT_NOW = new Date("2026-06-15T12:00:00Z")

/**
 * The kit's calendar: the Gregorian template's, with every app colour used by an event, and
 * events of each kind in today's month. Its id (-1) is no stored calendar's, and nobody is its
 * GM, so the store holding it is read-only and never saves it.
 */
export function kitCalendar(locale: TemplateLocale): Calendar {
  const template = gregorian.build({ locale, now: KIT_NOW, random: seededRandom(0) })

  const templateCategories: Category[] = template.categories.map((category, index) => ({
    id: index + 1,
    ...category
  }))
  const colourCategories: Category[] = rpgColors.map((color, index) => ({
    id: templateCategories.length + index + 1,
    name: color,
    color,
    hidden: false
  }))
  const categories = [...templateCategories, ...colourCategories]

  const templateEvents: CalendarEvent[] = template.events.map((event, index) => ({
    id: index + 1,
    title: event.title,
    description: event.description ?? undefined,
    location: event.location ?? undefined,
    startDate: event.startDate,
    endDate: event.endDate ?? undefined,
    hidden: event.hidden ?? false,
    repeat: event.repeat ?? undefined,
    category: event.category != null ? templateCategories[event.category] : undefined
  }))

  const { today } = template
  const day = (day: number): RPGDate => ({ ...today, day })
  const hiddenCategory = templateCategories.find((category) => category.hidden)
  const showcase: Omit<CalendarEvent, "id">[] = [
    ...colourCategories.map((category, index) => ({
      title: `${category.name} event`,
      startDate: day(index + 1),
      category
    })),
    { title: "No category", startDate: day(20), location: "Everywhere" },
    { title: "Hidden event", startDate: day(21), hidden: true, category: colourCategories[0] },
    ...(hiddenCategory
      ? [{ title: "In a hidden category", startDate: day(22), category: hiddenCategory }]
      : []),
    {
      title: "Four days long",
      startDate: day(23),
      endDate: day(26),
      description: "<p>A fair that lasts <strong>four days</strong>.</p>",
      category: colourCategories[rpgColors.indexOf("violet")]
    },
    {
      title: "Every month",
      startDate: day(27),
      repeat: { unit: "month", every: 1 },
      category: colourCategories[rpgColors.indexOf("teal")]
    }
  ]

  const character = (id: number, name: string, extra: Partial<CalendarCharacter>) => ({
    id,
    shortId: `kit-${id}`,
    name,
    hidden: false,
    ...extra
  })
  const characters: CalendarCharacter[] = [
    character(1, "Nene Reed", { birth: day(18) }),
    character(2, "Ysolde Marrow", {
      description: "Harbour captain of Gullhaven. She owes her ship to nobody.",
      birth: { ...day(19), year: today.year - 34 },
      portraitPath: "https://picsum.photos/id/1027/560/700"
    }),
    character(3, "Veil", { birth: { ...day(28), year: today.year - 40 }, hidden: true }),
    character(4, "Hask", { death: day(29) })
  ]

  return {
    id: -1,
    shortId: "kit",
    name: template.name,
    color: template.color,
    state: "published",
    world: {
      name: "Kit world",
      gmId: "00000000-0000-0000-0000-000000000000",
      state: "published"
    },
    today,
    months: template.months,
    weekdays: template.weekdays,
    weekStart: template.weekStart,
    leapRules: template.leapRules,
    seasons: template.seasons,
    eras: template.eras,
    moons: template.moons,
    categories,
    events: [
      ...templateEvents,
      ...showcase.map((event, index) => ({ ...event, id: templateEvents.length + index + 1 }))
    ],
    characters
  }
}
