/**
 * Why a specimen is marked `known-issue`: the axe rule it fails, then the reason. Axe leaves the
 * marked specimens out (`test/e2e/designKit.browser.spec.ts`); the entries named in brackets in
 * `incoherences.ts` say where the app sets what fails.
 */

export const RED_FILL =
  "color-contrast: light text on --destructive, 3.3:1 in light mode (a11y-destructive-fill)"

export const RED_TEXT =
  "color-contrast: red text on the background, 3.4:1 to 3.8:1 (a11y-destructive-text)"

export const EVENT_COLOUR =
  "color-contrast: white text on this event colour, under 4.5:1 (event-tile-contrast)"

export const EVENT_HOVER =
  "color-contrast: the hover mixes the background into the tile, 2.7:1 (a11y-event-tile-hover)"

export const PANEL_FIELD =
  "color-contrast: dark text on the dark field in dark mode, 1.1:1 (a11y-panel-fields)"

/** The event colours whose white text is under 4.5:1 */
export const LOW_CONTRAST_COLOURS = ["green", "emerald", "teal", "cyan", "sky"]
