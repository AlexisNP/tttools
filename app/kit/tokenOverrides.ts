/**
 * Theme values edited in the kit's theme editor: what they override, as CSS for the page and as
 * CSS to paste into `app/assets/theme.css`. Pure, so that it can be tested without a browser.
 */
export interface TokenOverrides {
  /** Light mode values (`:root` in theme.css) */
  light: Record<string, string>
  /** Dark mode values (`.dark` in theme.css) */
  dark: Record<string, string>
  /** Values both modes share: the radius and the font */
  shared: Record<string, string>
  /** A stylesheet loading the font, as the user typed it; empty for none */
  fontUrl: string
}

export function emptyOverrides(): TokenOverrides {
  return { light: {}, dark: {}, shared: {}, fontUrl: "" }
}

/** A custom property's name */
const NAME = /^--[a-z0-9-]+$/i

/**
 * A value that cannot end its declaration or its rule early: whatever was stored, the style
 * element holds the declarations it means and nothing else
 */
function isSafeValue(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && !/[;{}<>]/.test(value)
}

function declarations(values: Record<string, string>): string[] {
  return Object.entries(values)
    .filter(([name, value]) => NAME.test(name) && isSafeValue(value))
    .map(([name, value]) => `  ${name}: ${value.trim()};`)
}

function rule(selector: string, lines: string[]): string {
  return lines.length ? `${selector} {\n${lines.join("\n")}\n}` : ""
}

/**
 * The overrides as the page applies them. Unlayered, they beat theme.css (in the `theme`
 * layer). Light values go on a root that is not dark, so that they never reach dark mode; the
 * kit's dark copies are `.dark` elements, which dark values and shared values reach too.
 */
export function overridesCss(overrides: TokenOverrides): string {
  return [
    rule(":root:not(.dark)", declarations(overrides.light)),
    rule(".dark", declarations(overrides.dark)),
    rule(":root,\n.dark", declarations(overrides.shared))
  ]
    .filter(Boolean)
    .join("\n")
}

/** The same values as theme.css writes them, to paste over its own */
export function themeCss(overrides: TokenOverrides): string {
  const shared = declarations(overrides.shared)
  const font = isSafeUrl(overrides.fontUrl)
    ? `/* Font stylesheet, to load in the app's head: ${overrides.fontUrl} */`
    : ""
  return [
    font,
    rule(":root", [...declarations(overrides.light), ...shared]),
    rule(".dark", [...declarations(overrides.dark), ...shared])
  ]
    .filter(Boolean)
    .join("\n\n")
}

/** A web address the editor may load a stylesheet from */
export function isSafeUrl(url: unknown): url is string {
  if (typeof url !== "string" || !url) return false
  try {
    return ["http:", "https:"].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

function stringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(([name, v]) => NAME.test(name) && isSafeValue(v))
  ) as Record<string, string>
}

/** Overrides as stored, whatever was stored: anything unusable is dropped */
export function parseOverrides(json: unknown): TokenOverrides {
  let value = json
  if (typeof json === "string") {
    try {
      value = JSON.parse(json)
    } catch {
      return emptyOverrides()
    }
  }
  if (!value || typeof value !== "object") return emptyOverrides()

  const stored = value as Record<string, unknown>
  return {
    light: stringRecord(stored.light),
    dark: stringRecord(stored.dark),
    shared: stringRecord(stored.shared),
    fontUrl: isSafeUrl(stored.fontUrl) ? stored.fontUrl : ""
  }
}
