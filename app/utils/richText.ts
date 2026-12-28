// The default export: the dev server's module runner loses xss's named exports (CommonJS), and
// server rendering then failed on every page showing a description
import filterXSS, { type IFilterXSSOptions, type IWhiteList } from "xss"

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
