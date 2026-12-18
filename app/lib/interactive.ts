/**
 * Shared class strings for every interactive UI element, from DESIGN.md's states table.
 *
 * Colour roles:
 * - primary (sea-green): the main action
 * - ink (foreground): what is selected (on, active, checked)
 * - kraft (muted): hover fills of everything that is not the main action
 * - accent (terracotta): keyboard focus ring (via --ring) and "now". Never a fill behind text
 * - destructive (brick): destructive actions only
 *
 * Every class must be written out in full here: Tailwind only generates classes it finds
 * literally in the source, so never build them by concatenation.
 */

/** Pointer cursor: Tailwind v4 no longer sets it on buttons */
export const clickable = "cursor-pointer"

/** Keyboard-only focus ring (terracotta through --ring) */
export const focusRing =
  "ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

/** Disabled native controls (`disabled` attribute) */
export const disabledState = "disabled:pointer-events-none disabled:opacity-50"

/* Hover and pressed styles, one per Button variant */

/** Solid sea-green: one step toward the ink on hover, two and 1px lower when pressed */
export const solidHover =
  "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed active:translate-y-px"

/** Ink border, kraft on hover, darker kraft when pressed */
export const outlineHover = "border border-foreground hover:bg-muted active:bg-muted-pressed"

/** Kraft fill, darker on hover, 1px lower when pressed */
export const secondaryHover =
  "bg-secondary text-secondary-foreground hover:bg-muted-pressed active:translate-y-px"

/** Transparent, kraft on hover, darker kraft when pressed */
export const ghostHover = "hover:bg-muted hover:text-foreground active:bg-muted-pressed"

/* Fields (text inputs, selects, tags inputs) */

/** Field box: the field fill inside a border that keeps 3:1 on the paper */
export const fieldBase = "rounded-md border border-input bg-field text-sm transition-colors"

/** Ink border on hover, not when the field is disabled */
export const fieldHover = "enabled:hover:border-foreground"

/**
 * A wrong field (`aria-invalid="true"`): a 2px brick edge, drawn as the border plus an inset
 * ring so the text does not move. Scoped to `enabled:hover:` too, so hovering keeps it.
 */
export const fieldInvalid =
  "aria-invalid:border-destructive aria-invalid:inset-ring-1 aria-invalid:inset-ring-destructive aria-invalid:enabled:hover:border-destructive"

/** Field focus ring when the focused element is inside the box (e.g. tags input) */
export const fieldFocusWithin =
  "ring-offset-background has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2"

/** Disabled fields: kraft and faded ink. They stay hoverable so the cursor explains why nothing happens */
export const fieldDisabled =
  "disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground"

/* List items (dropdown menu, select, command) */

/** Row inside a menu or list */
export const itemBase =
  "relative flex cursor-pointer select-none items-center rounded-sm text-sm outline-hidden transition-colors"

/**
 * Ghost button hover, applied to the highlighted item.
 * Reka sets `data-highlighted` for both mouse hover and keyboard navigation.
 */
export const itemHighlight = "data-highlighted:bg-muted data-highlighted:text-foreground"

/** A destructive item (delete…): brick, and filled with brick when highlighted, over `itemHighlight` */
export const itemDestructive =
  "text-destructive data-highlighted:bg-destructive data-highlighted:text-destructive-foreground"

/** Disabled items (Reka sets `data-disabled`, not the `disabled` attribute) */
export const itemDisabled = "data-disabled:pointer-events-none data-disabled:opacity-50"

/** Trigger of an open menu or submenu: stays highlighted like a hovered ghost button */
export const ghostOpen = "data-[state=open]:bg-muted data-[state=open]:text-foreground"

/** Current choice in a list of options (paired with a check icon), when not a solid fill */
export const selectedText = "text-foreground font-medium"

/*
 * Selected states: printed in ink, a fact rather than an action. The hover keeps the ink.
 * Reka names the state differently per component, hence one string each.
 * The selected hover is scoped to the state (`data-[state=x]:hover:`) so its higher
 * specificity beats the plain hover fill, whatever the order Tailwind emits them in.
 */

/** Toggle, toggle group item */
export const onFill =
  "data-[state=on]:bg-foreground data-[state=on]:text-background data-[state=on]:hover:bg-foreground data-[state=on]:hover:text-background"

/** Tab trigger */
export const activeFill =
  "data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:hover:bg-foreground data-[state=active]:hover:text-background"

/** Checkbox, switch */
export const checkedFill =
  "data-[state=checked]:bg-foreground data-[state=checked]:text-background data-[state=checked]:hover:bg-foreground"

/** Unchecked checkbox: kraft on hover */
export const uncheckedHover = "data-[state=unchecked]:hover:bg-muted"

/** Current page in a pagination: Reka marks it with `aria-current="page"` */
export const currentPageFill =
  "aria-[current=page]:bg-foreground aria-[current=page]:text-background aria-[current=page]:hover:bg-foreground aria-[current=page]:hover:text-background"

/*
 * Navigation links. NuxtLink sets `aria-current="page"` on the link to the page shown, and the
 * current link is marked by more than its colour: an underline in the navbar, a rule on the
 * left in the sidebar.
 */

/** Navbar link: ink, underlined on hover and when current */
export const navLink =
  "rounded-sm text-foreground underline-offset-4 decoration-1 hover:underline aria-[current=page]:underline"

/** Sidebar menu link: faded ink, kraft on hover, the current page in ink with an ink rule */
export const sidebarLink =
  "border-l-2 border-transparent text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted-pressed active:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
