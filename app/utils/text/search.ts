/**
 * Text as the search compares it: lower case, without accents, spaces or punctuation, so
 * "fete du roi" finds "Fête du Roi" and "l'été" finds "L’Été".
 */
export function toSearchText(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      // NFD splits accented letters into the letter and its accent marks
      .replace(/\p{M}/gu, "")
      // Ligatures have no decomposed form
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .replace(/[^\p{L}\p{N}]/gu, "")
  )
}

/** The words of a description, as the search compares them */
export function htmlToSearchText(html: string): string {
  return toSearchText(html.replace(/<[^>]*>|&[#\w]+;/g, " "))
}

/** Text as searches compare it: lower case, without accents ("Révolution" → "revolution") */
export function searchableText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}
