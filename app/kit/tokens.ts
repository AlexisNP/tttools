/** The theme's values, as `app/assets/theme.css` declares them (plus Tailwind's sans font) */

export interface ThemeToken {
  name: string
  group: "Surfaces" | "Brand" | "Status" | "Shape" | "Type"
  kind: "color" | "length" | "font"
}

export const THEME_TOKENS: ThemeToken[] = [
  { name: "--background", group: "Surfaces", kind: "color" },
  { name: "--foreground", group: "Surfaces", kind: "color" },
  { name: "--muted", group: "Surfaces", kind: "color" },
  { name: "--muted-foreground", group: "Surfaces", kind: "color" },
  { name: "--popover", group: "Surfaces", kind: "color" },
  { name: "--popover-foreground", group: "Surfaces", kind: "color" },
  { name: "--popover-border", group: "Surfaces", kind: "color" },
  { name: "--card", group: "Surfaces", kind: "color" },
  { name: "--card-foreground", group: "Surfaces", kind: "color" },
  { name: "--border", group: "Surfaces", kind: "color" },
  { name: "--input", group: "Surfaces", kind: "color" },

  { name: "--primary", group: "Brand", kind: "color" },
  { name: "--primary-foreground", group: "Brand", kind: "color" },
  { name: "--primary-strong", group: "Brand", kind: "color" },
  { name: "--secondary", group: "Brand", kind: "color" },
  { name: "--secondary-foreground", group: "Brand", kind: "color" },
  { name: "--accent", group: "Brand", kind: "color" },
  { name: "--accent-foreground", group: "Brand", kind: "color" },
  { name: "--accent-strong", group: "Brand", kind: "color" },

  { name: "--destructive", group: "Status", kind: "color" },
  { name: "--destructive-foreground", group: "Status", kind: "color" },
  { name: "--success", group: "Status", kind: "color" },
  { name: "--success-muted", group: "Status", kind: "color" },
  { name: "--success-foreground", group: "Status", kind: "color" },

  { name: "--radius", group: "Shape", kind: "length" },
  { name: "--font-sans", group: "Type", kind: "font" }
]

/** `--ring` is not edited on its own: theme.css sets it to the accent */
export const RING_TOKEN = "--ring"

export interface ContrastPair {
  fg: string
  bg: string
  /** Text needs 4.5:1, borders, rings and other UI parts 3:1 (WCAG 2.2, 1.4.3 and 1.4.11) */
  use: "text" | "ui"
}

export const CONTRAST_PAIRS: ContrastPair[] = [
  { fg: "--foreground", bg: "--background", use: "text" },
  { fg: "--muted-foreground", bg: "--background", use: "text" },
  { fg: "--muted-foreground", bg: "--muted", use: "text" },
  { fg: "--card-foreground", bg: "--card", use: "text" },
  { fg: "--popover-foreground", bg: "--popover", use: "text" },
  { fg: "--primary-foreground", bg: "--primary", use: "text" },
  { fg: "--primary-strong", bg: "--background", use: "text" },
  { fg: "--secondary-foreground", bg: "--secondary", use: "text" },
  { fg: "--accent-foreground", bg: "--accent", use: "text" },
  { fg: "--accent-strong", bg: "--background", use: "text" },
  { fg: "--destructive-foreground", bg: "--destructive", use: "text" },
  { fg: "--destructive", bg: "--background", use: "text" },
  { fg: "--success-foreground", bg: "--success", use: "text" },
  { fg: "--success-foreground", bg: "--success-muted", use: "text" },
  { fg: "--ring", bg: "--background", use: "ui" },
  { fg: "--input", bg: "--background", use: "ui" },
  { fg: "--border", bg: "--background", use: "ui" }
]

/** The minimum ratio for a pair's use */
export function contrastTarget(use: ContrastPair["use"]): number {
  return use === "text" ? 4.5 : 3
}
