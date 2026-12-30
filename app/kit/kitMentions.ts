import type { CalendarCharacter } from "@@/models/Characters"
import type { FindMention } from "@/utils/text/richText"

const inYear = (year: number) => ({ day: 1, month: 0, year })

export const kitMentioned = {
  portrait: {
    id: 11,
    shortId: "kit-ysolde1",
    name: "Ysolde Marrow",
    pronouns: "en:she/her, fr:elle",
    description: "Harbour captain of Gullhaven. She owes her ship to nobody.",
    hidden: false,
    birth: inYear(1418),
    portraitPath: "https://picsum.photos/id/1027/560/700"
  },
  plain: {
    id: 12,
    shortId: "kit-hask-12",
    name: "Hask",
    description: "Keeps the third bridge, and asks for a true story as a toll.",
    hidden: false,
    birth: inYear(1377),
    death: inYear(1449)
  },
  private: {
    id: 13,
    shortId: "kit-reeve13",
    name: "The Pale Reeve",
    description: "Collects the drowned's debts. Nobody has seen the face.",
    hidden: true,
    death: inYear(1449),
    portraitPath: "https://picsum.photos/id/338/560/700"
  },
  moderated: {
    id: 14,
    shortId: "kit-tobin14",
    name: "Tobin",
    hidden: false,
    moderation: { hiddenAt: "2026-06-15T10:00:00Z" }
  },
  long: {
    id: 15,
    shortId: "kit-aldous1",
    name: "Aldous Penhallow of Corvane, keeper of the drowned archives",
    description:
      "Writes the chronicle of every kingdom since the capital fell, and keeps back the pages that could start another war there.",
    hidden: false,
    birth: inYear(-120),
    death: inYear(1449),
    portraitPath: "https://picsum.photos/id/64/1200/600"
  }
} satisfies Record<string, CalendarCharacter>

export const kitPeople: CalendarCharacter[] = [
  ...Object.values(kitMentioned),
  ...["Maëlle d'Orsenne", "Aldith Mervane", "Aldren Voss", "Œrik", "Nene Adair"].map(
    (name, index) => ({ id: 21 + index, shortId: `kit-person${index}`, name, hidden: false })
  )
]

export type KitMentioned = keyof typeof kitMentioned

export const kitMention = (key: KitMentioned) =>
  `<span data-character="${kitMentioned[key].shortId}">${kitMentioned[key].name}</span>`

export const kitDeletedMention = '<span data-character="kit-deleted">Nene Reed</span>'

export const findKitMention: FindMention = (shortId) => {
  const character = kitPeople.find((character) => character.shortId === shortId)
  return character && { name: character.name, to: "#events", portrait: character.portraitPath }
}
