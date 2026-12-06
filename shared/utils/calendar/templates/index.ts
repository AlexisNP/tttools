/**
 * Calendar templates: ready-made calendars a GM creates in one click, written in their language.
 * Not exported from `#shared/utils/calendar`, so that only the template chooser loads them.
 *
 * - types.ts: what a template is and builds
 * - helpers.ts: months, seasons and moons in a few words, Gregorian day numbers, and sample
 *   categories and events (with the GM's private notes every template gets)
 * - one file per template; random.ts invents a calendar each time
 */
import { exandria } from "./exandria"
import { galifar } from "./galifar"
import { gregorian } from "./gregorian"
import { harptos } from "./harptos"
import { randomTemplate } from "./random"
import { republican } from "./republican"
import type { CalendarTemplate } from "./types"

export type * from "./types"

/** The templates, in the order the chooser lists them */
export const calendarTemplates: CalendarTemplate[] = [
  gregorian,
  exandria,
  harptos,
  republican,
  galifar,
  randomTemplate
]
