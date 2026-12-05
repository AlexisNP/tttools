import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGColor } from "@@/models/Color"
import type { RPGDate } from "@@/models/Date"
import type { Era } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import type { Moon } from "@@/models/Moon"
import type { Season } from "@@/models/Season"

/** The app's languages: a template writes its calendar in the user's */
export type TemplateLocale = "en" | "fr"

/** A text in each of the app's languages */
export type Localized = Record<TemplateLocale, string>

/** What a template may depend on when it builds its calendar */
export interface TemplateContext {
  locale: TemplateLocale
  /** The real date and time: calendars of our world start today */
  now: Date
  /** Random numbers in [0, 1), like `Math.random`; tests pass a fixed one */
  random: () => number
}

/**
 * A calendar as a template builds it: the body `/api/calendars/create` takes, without the world.
 * Months are in calendar order, numbered by their position; leap rules, seasons and eras point
 * to them by index.
 */
export interface TemplateCalendar {
  name: string
  color: RPGColor
  state: "draft"
  today: RPGDate
  months: CalendarMonth[]
  weekdays: string[]
  weekStart: number
  leapRules: LeapRule[]
  seasons: Season[]
  eras: Era[]
  /** None yet: sample events and their categories will come with the templates later */
  categories: []
  moons: Omit<Moon, "id">[]
}

export interface CalendarTemplate {
  /** Stable identifier, for keys and test ids */
  id: string
  /** The template's name, which its calendar takes too */
  name: Localized
  /** Where the calendar comes from: a game setting, or our world */
  setting: Localized
  /** More words the chooser's search matches, besides the name and setting */
  keywords: string[]
  /**
   * What the chooser says of the calendar, when its months, weeks and moons (counted from a
   * calendar it builds) would not say it: the random template's change every time
   */
  summary?: Localized
  build(context: TemplateContext): TemplateCalendar
}
