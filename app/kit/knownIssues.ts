/**
 * Why a specimen is marked `known-issue`: the axe rule it fails, then the reason. Axe leaves the
 * marked specimens out (`test/e2e/designKit.browser.spec.ts`); the entries named in brackets in
 * `incoherences.ts` say where the app sets what fails.
 */

export const RED_TEXT =
  "color-contrast: Tailwind's red-500 text on the background, 3.8:1 (a11y-destructive-text)"

export const PANEL_FIELD =
  "color-contrast: dark text on the dark field in dark mode, 1.1:1 (a11y-panel-fields)"
