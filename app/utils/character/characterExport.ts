import type { Calendar } from "@@/models/CalendarConfig"
import { inCalendarOrder } from "@@/models/CalendarMonth"
import { categoryNameKey, type Category } from "@@/models/Category"
import {
  CHARACTERS_EXPORT_FORMAT,
  CHARACTERS_EXPORT_VERSION,
  type CharactersExport,
  type ImportCharactersRequest,
  type ReadCharactersExport
} from "@@/models/CharacterExport"
import {
  CHARACTERS_MAX,
  characterIssues,
  isPrivateCharacter,
  isYearOnly,
  type Character
} from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import { calendarFrame, characterForVisitors, isCalendarDate } from "#shared/utils/calendar"
import { mainFirst } from "~/utils/calendar/mainCalendar"
import { keepYears } from "~/utils/character/characterForm"

type ExportedCharacter = CharactersExport["characters"][number]
type ExportedRelationship = NonNullable<ExportedCharacter["relationships"]>[number]
type ExportedCalendar = CharactersExport["calendars"][number]

export interface ExportWorld {
  characters: Pick<Character, "hidden" | "categories" | "moderation">[]
  calendars: Calendar[]
}

export interface CharactersExportOptions {
  withPrivate: boolean
  now?: Date
  portraits?: Map<number, string>
}

export function isSeenByVisitors({
  hidden,
  categories,
  moderation
}: ExportWorld["characters"][number]): boolean {
  return !isPrivateCharacter({ hidden, categories }) && !moderation?.hiddenAt
}

function unseenCategoryIds({ characters }: ExportWorld): Set<number | undefined> {
  const seen = new Set<number | undefined>()
  const used = new Set<number | undefined>()
  for (const character of characters) {
    const isSeen = isSeenByVisitors(character)
    for (const { id, secret } of character.categories ?? []) {
      used.add(id)
      if (isSeen && !secret) seen.add(id)
    }
  }
  return new Set([...used].filter((id) => !seen.has(id)))
}

function characterInCopy(
  character: Character,
  unseenCategories: Set<number | undefined>
): Character | null {
  const shown = characterForVisitors(character)
  if (!shown) return null
  return {
    ...character,
    ...shown,
    hiddenBirth: false,
    hiddenDeath: false,
    sections: character.sections?.filter(({ hidden }) => !hidden),
    relationships: character.relationships?.filter(
      ({ hidden, target }) =>
        !hidden &&
        !target.isPrivate &&
        !(target.type === "category" && unseenCategories.has(target.id))
    )
  }
}

function placesOf<T>() {
  const items: T[] = []
  const places = new Map<unknown, number>()
  return {
    items,
    place(key: unknown, item: () => T): number {
      const known = places.get(key)
      if (known !== undefined) return known
      places.set(key, items.length)
      return items.push(item()) - 1
    }
  }
}

function isPublicCalendar({ state, moderation }: Calendar): boolean {
  return state === "published" && !moderation?.hiddenAt
}

function monthNames({ months }: Calendar): string[] {
  return inCalendarOrder(months).map(({ name }) => name)
}

export function exportedCharacters(
  characters: Character[],
  world: ExportWorld,
  withPrivate: boolean
): Character[] {
  if (withPrivate) return characters
  const unseenCategories = unseenCategoryIds(world)
  return characters.flatMap((character) => characterInCopy(character, unseenCategories) ?? [])
}

export function toCharactersExport(
  characters: Character[],
  world: ExportWorld,
  { withPrivate, now = new Date(), portraits }: CharactersExportOptions
): CharactersExport {
  const kept = exportedCharacters(characters, world, withPrivate)
  const characterPlaces = new Map(kept.map(({ id }, place) => [id, place]))
  const calendarsById = new Map(
    world.calendars
      .filter((calendar) => withPrivate || isPublicCalendar(calendar))
      .map((calendar) => [calendar.id, calendar])
  )
  const usedCalendars = placesOf<ExportedCalendar>()
  const usedCategories = placesOf<CharactersExport["categories"][number]>()

  const categoryPlace = ({ name, color, hidden }: Omit<Category, "id">) =>
    usedCategories.place(categoryNameKey(name), () => ({
      name,
      ...(color && { color }),
      hidden: !!hidden
    }))

  const datesOf = (character: Character) => {
    const { birth, death, calendarId } = character
    if (!birth && !death) return {}

    const calendar = calendarId ? calendarsById.get(calendarId) : undefined
    const isWrong = characterIssues(character).length > 0
    const toDate = (date: RPGDate): RPGDate =>
      isWrong || isYearOnly(date) || !calendar?.months[date.month]
        ? keepYears(date)
        : { day: date.day, month: date.month, year: date.year }

    return {
      ...(calendar && {
        calendar: usedCalendars.place(calendar.id, () => ({
          name: calendar.name,
          months: monthNames(calendar)
        }))
      }),
      ...(birth && { birth: toDate(birth), ...(character.hiddenBirth && { hiddenBirth: true }) }),
      ...(death && { death: toDate(death), ...(character.hiddenDeath && { hiddenDeath: true }) })
    }
  }

  const toExported = (character: Character): ExportedCharacter => {
    const portrait = portraits?.get(character.id)
    const categories = (character.categories ?? []).map((category) => ({
      category: categoryPlace(category),
      ...(category.secret && { secret: true })
    }))
    const sections = (character.sections ?? []).map(({ title, content, hidden }) => ({
      title,
      content,
      hidden
    }))
    const relationships = (character.relationships ?? []).flatMap(
      ({ name, hidden, color: arrowColor, target }): ExportedRelationship[] => {
        const details = { name, hidden, ...(arrowColor && { color: arrowColor }) }
        if (target.type === "category") {
          const { name: categoryName, color, isPrivate } = target
          const category = categoryPlace({ name: categoryName, color, hidden: isPrivate })
          return [{ ...details, category }]
        }
        if (target.type !== "character") return []
        const place = characterPlaces.get(target.id)
        return place === undefined ? [] : [{ ...details, character: place }]
      }
    )

    return {
      name: character.name,
      ...(character.pronouns && { pronouns: character.pronouns }),
      ...(character.description && { description: character.description }),
      hidden: character.hidden,
      ...datesOf(character),
      ...(character.wiki && { wiki: character.wiki }),
      ...(portrait && { portrait }),
      ...(categories.length && { categories }),
      ...(sections.length && { sections }),
      ...(relationships.length && { relationships })
    }
  }

  const exported = kept.map(toExported)
  return {
    format: CHARACTERS_EXPORT_FORMAT,
    version: CHARACTERS_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    calendars: usedCalendars.items,
    categories: usedCategories.items,
    characters: exported
  }
}

export function matchingCalendar(
  exported: ExportedCalendar,
  calendars: Calendar[]
): Calendar | undefined {
  const matching = mainFirst(calendars).filter((calendar) => {
    const names = monthNames(calendar)
    return (
      names.length === exported.months.length &&
      names.every((name, index) => name.trim() === exported.months[index]!.trim())
    )
  })
  return matching.find(({ name }) => name.trim() === exported.name.trim()) ?? matching[0]
}

export interface ImportWorld {
  characters: Pick<Character, "id" | "name">[]
  calendars: Calendar[]
  categories: Category[]
}

export interface ImportOptions {
  skipPresent: boolean
  allPrivate: boolean
}

export interface ImportSummary {
  count: number
  portraits: number
  public: number
  private: number
  newCategories: string[]
  calendars: string[]
  yearsOnly: { count: number; calendars: string[] }
  present: number
  isWorldFull: boolean
}

export interface ImportPlan {
  body: ImportCharactersRequest
  portraits: (string | null)[]
  summary: ImportSummary
}

export function planImport(
  file: ReadCharactersExport,
  world: ImportWorld,
  { skipPresent, allPrivate }: ImportOptions
): ImportPlan {
  const idsByName = new Map<string, number>()
  for (const { id, name } of world.characters) {
    const key = categoryNameKey(name)
    idsByName.set(key, Math.min(id, idsByName.get(key) ?? id))
  }
  const presentIds = file.characters.map(({ name }) => idsByName.get(categoryNameKey(name)))
  const newPlaces = new Map<number, number>()
  const imported = file.characters.filter((_, place) => {
    if (skipPresent && presentIds[place] !== undefined) return false
    newPlaces.set(place, newPlaces.size)
    return true
  })

  const matches = file.calendars.map((exported) => {
    const calendar = matchingCalendar(exported, world.calendars)
    return (
      calendar && {
        calendar,
        frame: calendarFrame(calendar.months, calendar.leapRules ?? [], calendar.eras ?? [])
      }
    )
  })
  const placedOn = new Set<string>()
  const missingCalendars = new Set<string>()
  let yearsOnlyCount = 0

  const datesOf = ({
    birth,
    death,
    calendar: place
  }: ReadCharactersExport["characters"][number]) => {
    const match = place === null ? undefined : matches[place]
    const isKept = (date: RPGDate) => !!match && isCalendarDate(date, match.frame)
    const fullDates = [birth, death].filter(
      (date) => date !== null && !isYearOnly(date)
    ) as RPGDate[]

    if (match && fullDates.some(isKept)) placedOn.add(match.calendar.name)
    if (!fullDates.every(isKept)) {
      yearsOnlyCount++
      if (!match && place !== null) missingCalendars.add(file.calendars[place]!.name)
    }

    const toDate = (date: RPGDate | null) => date && (isKept(date) ? date : keepYears(date))
    return { calendarId: match?.calendar.id ?? null, birth: toDate(birth), death: toDate(death) }
  }

  const worldCategories = new Map(
    world.categories.map((category) => [categoryNameKey(category.name), category])
  )
  const usedCategories = placesOf<ImportCharactersRequest["categories"][number]>()
  const categoryPlace = (place: number) =>
    usedCategories.place(place, () => file.categories[place]!)

  const characters = imported.map((character) => {
    const { calendar: _calendar, portrait: _portrait, ...details } = character
    return {
      ...details,
      ...datesOf(character),
      hidden: allPrivate || character.hidden,
      categories: character.categories.map(({ category, secret }) => ({
        category: categoryPlace(category),
        secret
      })),
      relationships: character.relationships.map(({ character: place, category, ...details }) => {
        if (category !== undefined) return { ...details, category: categoryPlace(category) }
        const newPlace = newPlaces.get(place!)
        return newPlace === undefined
          ? { ...details, characterId: presentIds[place!]! }
          : { ...details, character: newPlace }
      })
    }
  })

  const categories = usedCategories.items
  const settledCategories = categories.map(
    (category) => worldCategories.get(categoryNameKey(category.name)) ?? category
  )
  const privateCount = characters.filter(({ hidden, categories: links }) =>
    isPrivateCharacter({
      hidden,
      categories: links.map(({ category, secret }) => ({
        ...settledCategories[category]!,
        secret
      }))
    })
  ).length
  const portraits = imported.map(({ portrait }) => portrait)

  return {
    body: { categories, characters },
    portraits,
    summary: {
      count: characters.length,
      portraits: portraits.filter(Boolean).length,
      public: characters.length - privateCount,
      private: privateCount,
      newCategories: categories
        .filter(({ name }) => !worldCategories.has(categoryNameKey(name)))
        .map(({ name }) => name),
      calendars: [...placedOn],
      yearsOnly: { count: yearsOnlyCount, calendars: [...missingCalendars] },
      present: presentIds.filter((id) => id !== undefined).length,
      isWorldFull: world.characters.length + characters.length > CHARACTERS_MAX
    }
  }
}
