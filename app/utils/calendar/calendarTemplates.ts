import { isRegularMonth } from "@@/models/CalendarMonth"
import type { RPGColor } from "@@/models/Color"
import type { CalendarTemplate, TemplateLocale } from "#shared/utils/calendar/templates"
import { seededRandom } from "#shared/utils/calendar/templates/random"

/** What the template chooser shows of a template's calendar */
export interface TemplateFacts {
  color: RPGColor
  /** Regular months: blocks of extra days are not months to a reader */
  months: number
  /** Days of the week; 0 without weeks */
  weekLength: number
  moons: number
}

/**
 * The facts of the calendar `template` builds today, in `locale`. The random template draws
 * from a fixed seed here: its own `summary` says what its calendars have instead.
 */
export function templateFacts(template: CalendarTemplate, locale: TemplateLocale): TemplateFacts {
  const calendar = template.build({ locale, now: new Date(), random: seededRandom(0) })
  return {
    color: calendar.color,
    months: calendar.months.filter(isRegularMonth).length,
    weekLength: calendar.weekdays.length,
    moons: calendar.moons.length
  }
}

/** Text as searches compare it: lower case, without accents ("Révolution" → "revolution") */
export function searchableText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}

/**
 * The templates matching `query`: each of its words is in a template's name or setting, in
 * either language, or in its keywords, ignoring case and accents. An empty query matches all.
 */
export function matchingTemplates(
  templates: CalendarTemplate[],
  query: string
): CalendarTemplate[] {
  const words = searchableText(query).split(/\s+/).filter(Boolean)
  if (!words.length) return templates

  return templates.filter((template) => {
    const text = searchableText(
      [
        ...Object.values(template.name),
        ...Object.values(template.setting),
        ...template.keywords
      ].join(" ")
    )
    return words.every((word) => text.includes(word))
  })
}
