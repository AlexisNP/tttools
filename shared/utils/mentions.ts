const MENTION = /<span data-character="([\w-]{11})">([^<]*)<\/span>/g

const MENTION_ID = /^[\w-]{11}$/

export function isMentionId(id: string | null): id is string {
  return id !== null && MENTION_ID.test(id)
}

export function mentionedIds(html: string | null | undefined): string[] {
  return [...new Set(Array.from((html ?? "").matchAll(MENTION), ([, id]) => id!))]
}

export function replaceMentions(
  html: string,
  replace: (shortId: string, name: string, mention: string) => string
): string {
  return html.replace(MENTION, (mention, id: string, name: string) => replace(id, name, mention))
}

export function withoutMentions(html: string, isKept?: (shortId: string) => boolean): string {
  return replaceMentions(html, (id, name, mention) => (isKept?.(id) ? mention : name))
}
