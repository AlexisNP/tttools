import type { CalendarCharacter } from "@@/models/Characters"
import { toSearchText } from "~/utils/text/search"

export const MENTION_ROWS = 8

export function mentionRows(
  characters: CalendarCharacter[],
  query: string,
  locale?: string
): CalendarCharacter[] {
  const searched = toSearchText(query)
  const byName = new Intl.Collator(locale, { sensitivity: "base", numeric: true })

  return characters
    .map((character) => ({ character, position: toSearchText(character.name).indexOf(searched) }))
    .filter(({ position }) => position !== -1)
    .sort(
      (a, b) =>
        Number(a.position > 0) - Number(b.position > 0) ||
        byName.compare(a.character.name, b.character.name)
    )
    .slice(0, MENTION_ROWS)
    .map(({ character }) => character)
}

export function splitAtMatch(name: string, query: string): [string, string, string] {
  const searched = toSearchText(query)
  const position = toSearchText(name).indexOf(searched)
  if (!searched || position === -1) return [name, "", ""]

  const letters = [...name.normalize("NFC")]
  const lengthOf = (count: number) => toSearchText(letters.slice(0, count).join("")).length
  let start = 0
  while (lengthOf(start + 1) <= position) start++
  let end = start
  while (lengthOf(end) < position + searched.length) end++

  return [
    letters.slice(0, start).join(""),
    letters.slice(start, end).join(""),
    letters.slice(end).join("")
  ]
}
