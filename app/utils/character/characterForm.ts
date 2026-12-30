import type { Calendar } from "@@/models/CalendarConfig"
import { isWebLink } from "@@/models/CalendarEvent"
import {
  NO_MONTH,
  SECTION_CONTENT_MAX,
  characterIssues,
  characterSchema,
  isYearOnly,
  type Character,
  type CharacterRequest,
  type CharacterSectionRequest
} from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import { mainFirst } from "~/utils/calendar/mainCalendar"
import { descriptionText } from "~/utils/text/richText"
import { toFormImage, type FormImage } from "~/utils/browser/imageForm"

export interface FormCharacterDate {
  date: RPGDate | null
  yearOnly: boolean
  hidden: boolean
}

export interface FormCharacter {
  name: string
  pronouns: string
  description: string
  categoryIds: number[]
  secretCategoryIds: number[]
  hidden: boolean
  calendarId: number | null
  birth: FormCharacterDate
  death: FormCharacterDate
  wiki: string
  portrait: FormImage
}

export function keepYears(date: RPGDate): RPGDate {
  return { day: 1, month: NO_MONTH, year: date.year }
}

export function toFormCharacter(
  character: Character | undefined,
  calendars: Calendar[]
): FormCharacter {
  const calendar = calendars.find(({ id }) => id === character?.calendarId)
  const shown = calendar ?? mainFirst(calendars)[0]
  const toDate = (date: RPGDate | null | undefined, hidden = false): FormCharacterDate => {
    if (!date) return { date: null, yearOnly: !shown, hidden }
    const hasMonth = !isYearOnly(date) && date.month < (calendar?.months.length ?? 0)
    return { date: hasMonth ? { ...date } : keepYears(date), yearOnly: !hasMonth, hidden }
  }

  return {
    name: character?.name ?? "",
    pronouns: character?.pronouns ?? "",
    description: character?.description ?? "",
    categoryIds: (character?.categories ?? []).flatMap(({ id }) => id ?? []),
    secretCategoryIds: (character?.categories ?? []).flatMap(({ id, secret }) =>
      secret && id ? id : []
    ),
    hidden: character?.hidden ?? true,
    calendarId: shown?.id ?? null,
    birth: toDate(character?.birth, character?.hiddenBirth),
    death: toDate(character?.death, character?.hiddenDeath),
    wiki: character?.wiki ?? "",
    portrait: toFormImage(character?.portraitPath)
  }
}

export function toCharacter(form: FormCharacter): CharacterRequest {
  return {
    name: form.name.trim(),
    pronouns: form.pronouns.trim() || null,
    description: form.description.trim() || null,
    categoryIds: form.categoryIds,
    secretCategoryIds: form.secretCategoryIds,
    hidden: form.hidden,
    calendarId: form.calendarId,
    birth: form.birth.date,
    death: form.death.date,
    hiddenBirth: form.birth.hidden,
    hiddenDeath: form.death.hidden,
    wiki: form.wiki.trim() || null
  }
}

export function isValidFormWiki(wiki: string): boolean {
  return !wiki.trim() || isWebLink(wiki)
}

export function isDeathFirst(form: FormCharacter): boolean {
  return characterIssues({ birth: form.birth.date, death: form.death.date }).length > 0
}

export function datesOnCalendar(form: FormCharacter): "both" | "birth" | "death" | null {
  if (!form.calendarId) return null
  const [birth, death] = [form.birth, form.death].map(({ date, yearOnly }) => !!date && !yearOnly)
  if (birth && death) return "both"
  if (birth) return "birth"
  return death ? "death" : null
}

export function isValidFormCharacter(form: FormCharacter): boolean {
  return characterSchema.safeParse(toCharacter(form)).success && !isDeathFirst(form)
}

export function toSection(form: CharacterSectionRequest): CharacterSectionRequest {
  return {
    title: form.title.trim(),
    content: descriptionText(form.content) ? form.content : "",
    hidden: form.hidden
  }
}

export function isSectionTooLong({ content }: CharacterSectionRequest): boolean {
  return content.length > SECTION_CONTENT_MAX
}

export function isSameSection(a: CharacterSectionRequest, b: CharacterSectionRequest): boolean {
  const [one, other] = [toSection(a), toSection(b)]
  return one.title === other.title && one.content === other.content && one.hidden === other.hidden
}
