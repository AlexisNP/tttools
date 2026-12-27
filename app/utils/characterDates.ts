import type { Character } from "@@/models/Characters"

export interface CardDates {
  key: "lived" | "bornIn" | "diedIn"
  years: Record<string, number>
}

export function cardDates({ birth, death }: Pick<Character, "birth" | "death">): CardDates | null {
  if (birth && death) return { key: "lived", years: { birth: birth.year, death: death.year } }
  if (birth) return { key: "bornIn", years: { year: birth.year } }
  if (death) return { key: "diedIn", years: { year: death.year } }
  return null
}
