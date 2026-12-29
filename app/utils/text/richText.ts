// The default export: the dev server's module runner loses xss's named exports (CommonJS), and
// server rendering then failed on every page showing a description
import filterXSS, { type IFilterXSSOptions, type IWhiteList } from "xss"
import { replaceMentions } from "#shared/utils/mentions"

/**
 * The tags and attributes the description editor (Tiptap's StarterKit) writes. Descriptions are
 * stored as sent: a GM can write any HTML through the API or straight to the database, and it is
 * shown to every visitor of a public calendar or world.
 */
const RICH_TEXT_TAGS: IWhiteList = {
  p: [],
  br: [],
  hr: [],
  h1: [],
  h2: [],
  h3: [],
  h4: [],
  h5: [],
  h6: [],
  blockquote: [],
  ul: [],
  ol: ["start", "type"],
  li: [],
  pre: [],
  code: [],
  strong: [],
  b: [],
  em: [],
  i: [],
  s: [],
  u: [],
  a: ["href", "target", "rel"]
}

const OPTIONS: IFilterXSSOptions = {
  whiteList: RICH_TEXT_TAGS,
  // Other tags are dropped, keeping their text; script and style lose their content too
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"]
}

/** Description HTML that is safe to render with v-html */
export function sanitizeRichText(html: string | null | undefined): string {
  return html ? filterXSS(html, OPTIONS) : ""
}

export interface MentionLink {
  name: string
  to: string
  portrait?: string | null
}

export type FindMention = (shortId: string) => MentionLink | null | undefined

const MENTION_OPTIONS: IFilterXSSOptions = {
  ...OPTIONS,
  whiteList: { ...RICH_TEXT_TAGS, span: ["data-character"] }
}

const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")

export function richTextWithMentions(
  html: string | null | undefined,
  findMention: FindMention
): string {
  if (!html) return ""
  return replaceMentions(filterXSS(html, MENTION_OPTIONS), (shortId, storedName) => {
    const link = findMention(shortId)
    if (!link) return storedName
    const portrait = link.portrait
      ? `<img src="${escaped(link.portrait)}" alt="" decoding="async">`
      : ""
    return `<a class="character-mention" href="${escaped(link.to)}" data-character="${shortId}">${portrait}${escaped(link.name)}</a>`
  })
}

const BLOCK_TAGS = /<\/?(?:p|br|hr|h[1-6]|blockquote|ul|ol|li|pre)\b[^>]*>/gi

const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
  "&amp;": "&"
}

export function descriptionText(html: string | null | undefined): string {
  return (html ?? "")
    .replace(BLOCK_TAGS, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:lt|gt|quot|#39|nbsp|amp);/g, (entity) => ENTITIES[entity]!)
    .replace(/\s+/g, " ")
    .trim()
}
