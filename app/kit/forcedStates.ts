/**
 * Forced interaction states for the design kit: every CSS rule using :hover, :focus-visible,
 * :focus, :focus-within or :active gets a copy that also applies inside an element marked
 * `data-kit-state="hover"` (or "focus", "active"), so a specimen shows the state without
 * being hovered or focused.
 */

export type ForcedState = "hover" | "focus" | "active"

const STATE_OF_PSEUDO: Record<string, ForcedState> = {
  hover: "hover",
  "focus-visible": "focus",
  "focus-within": "focus",
  focus: "focus",
  active: "active"
}

// Tailwind escapes the colons of its class names (`.hover\:bg-x`): only unescaped ones are
// pseudo-classes. The lookahead keeps `:focus` from matching the start of `:focus-visible`.
const FORCED_PSEUDO = /(?<!\\):(hover|focus-visible|focus-within|focus|active)(?![\w-])/g

/** The selectors of a list, split on the commas outside parentheses and brackets */
export function splitSelectorList(selector: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0

  for (let i = 0; i < selector.length; i++) {
    const char = selector[i]
    if (char === "\\") {
      i++
    } else if (char === "(" || char === "[") {
      depth++
    } else if (char === ")" || char === "]") {
      depth--
    } else if (char === "," && depth === 0) {
      parts.push(selector.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(selector.slice(start).trim())

  return parts.filter((part) => part.length > 0)
}

/**
 * The selector of the forced copy of a rule: only the selectors of the list that use a forced
 * pseudo-class, each pseudo-class replaced by "inside an element forcing that state". Null when
 * nothing is forced, or when the selector is already a forced copy.
 */
export function forcedSelector(selector: string): string | null {
  if (selector.includes("data-kit-state")) return null

  const forced = splitSelectorList(selector)
    .filter((part) => part.search(FORCED_PSEUDO) !== -1)
    .map((part) =>
      part.replace(
        FORCED_PSEUDO,
        (_match, pseudo: string) => `:is([data-kit-state~="${STATE_OF_PSEUDO[pseudo]}"] *)`
      )
    )

  return forced.length > 0 ? forced.join(", ") : null
}

const mirroredSheets = new WeakSet<CSSStyleSheet>()

interface RuleParent {
  cssRules: CSSRuleList
  insertRule(rule: string, index?: number): number
}

function hasRules(rule: CSSRule): rule is CSSRule & RuleParent {
  return "cssRules" in rule && "insertRule" in rule
}

/** Copies the forced rules of `parent` and of the rules nested in it; returns how many */
function mirrorRules(parent: RuleParent): number {
  let copied = 0

  for (let index = 0; index < parent.cssRules.length; index++) {
    const rule = parent.cssRules[index]!

    if (rule instanceof CSSImportRule) {
      if (rule.styleSheet) copied += mirrorSheet(rule.styleSheet)
      continue
    }

    // Grouping rules (@media, @layer, @supports…) and, in development, style rules holding
    // nested ones (Tailwind writes `.hover\:x { &:hover { … } }`)
    if (hasRules(rule)) copied += mirrorRules(rule)

    if (!(rule instanceof CSSStyleRule)) continue
    const selector = forcedSelector(rule.selectorText)
    if (!selector) continue

    // Right after its original, in the same layer and media query, with the same specificity:
    // the copy wins and loses exactly where the real state would
    try {
      parent.insertRule(`${selector} ${rule.cssText.slice(rule.cssText.indexOf("{"))}`, index + 1)
      index++
      copied++
    } catch {
      // A rule the browser does not take back as text: the state is not forced for it
    }
  }

  return copied
}

function mirrorSheet(sheet: CSSStyleSheet): number {
  if (mirroredSheets.has(sheet)) return 0
  mirroredSheets.add(sheet)

  try {
    return mirrorRules(sheet)
  } catch {
    // Reading the rules of a stylesheet from another origin throws
    return 0
  }
}

/** Adds the forced copies to every stylesheet of `doc` not handled yet; returns how many */
export function mirrorForcedStates(doc: Document): number {
  let copied = 0
  for (const sheet of Array.from(doc.styleSheets)) copied += mirrorSheet(sheet)
  return copied
}
