const MENTION = /<span data-character="([\w-]{11})">([^<]*)<\/span>/g

export function mentionedIds(html: string | null | undefined): string[] {
  return [...new Set(Array.from((html ?? "").matchAll(MENTION), ([, id]) => id!))]
}

export function withoutMentions(html: string, isKept?: (shortId: string) => boolean): string {
  return html.replace(MENTION, (mention, id: string, name: string) =>
    isKept?.(id) ? mention : name
  )
}
