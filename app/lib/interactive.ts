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

/** Solid green, one step toward the ink on hover */
export const solidHover = "bg-primary text-primary-foreground hover:bg-primary-hover"

/** Bordered, fills with green on hover */
export const outlineHover = "border border-input hover:bg-primary hover:text-primary-foreground"

/** Neutral surface, light green on hover */
export const secondaryHover = "bg-secondary text-secondary-foreground hover:bg-primary/40"

/** Transparent, green on hover */
export const ghostHover = "hover:bg-primary-hover hover:text-primary-foreground"

/* Fields (text inputs, tags inputs) */

/** Field box: same border and radius as the outline button */
export const fieldBase = "rounded-md border border-input bg-background text-sm transition-colors"

/** Green border on hover, not when the field is disabled */
export const fieldHover = "enabled:hover:border-primary"

/** Field focus ring when the focused element is inside the box (e.g. tags input) */
export const fieldFocusWithin =
  "ring-offset-background has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2"

/** Disabled fields stay hoverable so the cursor explains why nothing happens */
export const fieldDisabled = "disabled:cursor-not-allowed disabled:opacity-50"

/* List items (dropdown menu, select, command) */

/** Row inside a menu or list */
export const itemBase =
  "relative flex cursor-pointer select-none items-center rounded-sm text-sm outline-hidden transition-colors"

/**
 * Ghost button hover, applied to the highlighted item.
 * Reka sets `data-highlighted` for both mouse hover and keyboard navigation.
 */
export const itemHighlight =
  "data-highlighted:bg-primary-hover data-highlighted:text-primary-foreground"

/** A destructive item (delete…): red, and filled with red when highlighted, over `itemHighlight` */
export const itemDestructive =
  "text-destructive data-highlighted:bg-destructive data-highlighted:text-destructive-foreground"

/** Disabled items (Reka sets `data-disabled`, not the `disabled` attribute) */
export const itemDisabled = "data-disabled:pointer-events-none data-disabled:opacity-50"

/** Trigger of an open menu or submenu: stays highlighted like a hovered ghost button */
export const ghostOpen =
  "data-[state=open]:bg-primary-hover data-[state=open]:text-primary-foreground"

/** Current choice in a list of options (paired with a check icon), when not a solid fill */
export const selectedText = "text-primary-strong"

/*
 * Selected states: look like the solid button, hover included.
 * Reka names the state differently per component, hence one string each.
 * The selected hover is scoped to the state (`data-[state=x]:hover:`) so its higher
 * specificity beats the plain hover tint, whatever the order Tailwind emits them in.
 */

/** Toggle, toggle group item */
export const onFill =
  "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary-hover"

/** Tab trigger */
export const activeFill =
  "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:hover:bg-primary-hover"

/** Checkbox, switch */
export const checkedFill =
  "data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=checked]:hover:bg-primary-hover"

/** Unchecked checkbox or switch: secondary button tint, hinting at the green it will turn */
export const uncheckedHover = "data-[state=unchecked]:hover:bg-primary/40"
