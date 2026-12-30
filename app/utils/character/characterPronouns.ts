const DEFAULT_LANGUAGE = "en"

export interface PronounSet {
  language: string
  words: string
}

export function parsePronouns(text: string): PronounSet[] {
  return text
    .split(",")
    .map((part) => {
      const colon = part.indexOf(":")
      const language = colon < 0 ? "" : part.slice(0, colon).trim().toLowerCase()
      return { language: language || DEFAULT_LANGUAGE, words: part.slice(colon + 1).trim() }
    })
    .filter(({ words }) => words)
}

export function shownPronouns(text: string | null | undefined, locale: string): string {
  const sets = parsePronouns(text ?? "")
  const inLocale = sets.filter(({ language }) => language === locale)
  return (inLocale.length ? inLocale : sets).map(({ words }) => words).join(", ")
}
