/**
 * The theme's values as its stylesheet writes them, for each mode whatever mode the page is in:
 * the `:root` and `.dark` rules of theme.css (and Tailwind's own for the font), read from the
 * page's stylesheets. A browser only shows one mode's computed values at a time.
 */
export interface ThemeValues {
  light: Record<string, string>
  dark: Record<string, string>
}

/** The style element holding the editor's overrides: not the theme's own values */
export const OVERRIDES_STYLE_ID = "kit-token-overrides"

function rulesOf(container: CSSStyleSheet | CSSGroupingRule | CSSStyleRule): CSSRule[] {
  try {
    return Array.from(container.cssRules ?? [])
  } catch {
    // A stylesheet from another origin cannot be read
    return []
  }
}

export function readThemeValues(doc: Document, names: string[]): ThemeValues {
  const values: ThemeValues = { light: {}, dark: {} }

  function visit(rule: CSSRule) {
    if (rule instanceof CSSStyleRule) {
      const selectors = rule.selectorText.split(",").map((selector) => selector.trim())
      const modes: (keyof ThemeValues)[] = []
      if (selectors.includes(":root")) modes.push("light")
      if (selectors.includes(".dark")) modes.push("dark")
      for (const name of names) {
        const value = rule.style.getPropertyValue(name).trim()
        if (value) for (const mode of modes) values[mode][name] = value
      }
    }
    if ("cssRules" in rule) rulesOf(rule as CSSGroupingRule).forEach(visit)
  }

  for (const sheet of Array.from(doc.styleSheets)) {
    if ((sheet.ownerNode as Element | null)?.id === OVERRIDES_STYLE_ID) continue
    rulesOf(sheet).forEach(visit)
  }

  // The dark rule only lists what differs from the root's
  for (const name of names) {
    const light = values.light[name]
    if (values.dark[name] === undefined && light !== undefined) values.dark[name] = light
  }
  return values
}

/** `value` with its `var(--x)` replaced by the values given, so that a canvas can paint it */
export function resolveVars(value: string, values: Record<string, string>, depth = 0): string {
  if (depth > 8) return value
  const resolved = value.replace(
    /var\((--[\w-]+)\)/g,
    (match, name: string) => values[name] ?? match
  )
  return resolved === value ? value : resolveVars(resolved, values, depth + 1)
}
