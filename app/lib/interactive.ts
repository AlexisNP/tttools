/**
 * Shared class strings for every interactive UI element, derived from the Button styles.
 *
 * Colour roles:
 * - primary (green): hover tints, and checked / on / active / selected states
 * - accent (amber): keyboard focus ring (via --ring), link hover, "current" markers. Never a large fill
 * - destructive (red): destructive actions only
 *
 * Every class must be written out in full here: Tailwind only generates classes it finds
 * literally in the source, so never build them by concatenation.
 */

/** Pointer cursor: Tailwind v4 no longer sets it on buttons */
export const clickable = "cursor-pointer"

/** Keyboard-only focus ring (amber through --ring) */
export const focusRing =
  "ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

/** Disabled native controls (`disabled` attribute) */
export const disabledState = "disabled:pointer-events-none disabled:opacity-50"

/* Hover styles, one per Button variant */

/** Solid green, lighter on hover */
export const solidHover = "bg-primary text-primary-foreground hover:bg-primary/70"

/** Bordered, fills with green on hover */
export const outlineHover = "border border-input hover:bg-primary hover:text-primary-foreground"

/** Neutral surface, light green on hover */
export const secondaryHover = "bg-secondary text-secondary-foreground hover:bg-primary/40"

/** Transparent, strong green on hover */
export const ghostHover = "hover:bg-primary/70 hover:text-primary-foreground"
