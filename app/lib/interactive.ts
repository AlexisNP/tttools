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
 * A wrong field: a 2px brick edge, drawn as the border plus an inset ring so the text does not
 * move. Set by `aria-invalid="true"`, or by the browser's own check (`required`, `min`…) once
 * the person has edited the field and left it (`:user-invalid`). Scoped to `enabled:hover:`
 * too, so hovering keeps it.
 */
export const fieldInvalid =
  "aria-invalid:border-destructive aria-invalid:inset-ring-1 aria-invalid:inset-ring-destructive aria-invalid:enabled:hover:border-destructive user-invalid:border-destructive user-invalid:inset-ring-1 user-invalid:inset-ring-destructive user-invalid:enabled:hover:border-destructive"

/**
 * The same edge on a button that opens a picker (a day in a popover): a button takes no
 * `aria-invalid`, so the form adds this class when the choice is wrong.
 */
export const invalidEdge =
  "border-destructive inset-ring-1 inset-ring-destructive hover:border-destructive"

/** Field focus ring when the focused element is inside the box (e.g. tags input) */
export const fieldFocusWithin =
  "ring-offset-background has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2"

/** Disabled fields: kraft and faded ink. They stay hoverable so the cursor explains why nothing happens */
export const fieldDisabled =
  "disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground"

/*
 * Underlined fields (names and titles at the top of a form, the description editor): no box,
 * a rule under the text. The rule follows the boxed fields: `--input` at rest, ink on hover,
 * and a 2px edge when focused (terracotta) or wrong (brick). The second pixel is a shadow, so
 * the text does not move.
 */

/** The rule under the text, its hover and its disabled state */
export const underlineField =
  "w-full border-0 border-b border-input bg-transparent transition-colors placeholder:text-muted-foreground not-disabled:hover:border-foreground disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground"

/** Focused: the rule in the focus colour, 2px */
export const underlineFocus =
  "focus-visible:outline-hidden focus-visible:border-ring focus-visible:shadow-[0_1px_0_0_var(--color-ring)] not-disabled:focus-visible:hover:border-ring"

/** The same, for a box whose editable part is inside it (the editor) */
export const underlineFocusWithin =
  "has-focus-visible:border-ring has-focus-visible:shadow-[0_1px_0_0_var(--color-ring)] not-disabled:hover:has-focus-visible:border-ring"

/**
 * Wrong: the rule in brick, 2px, once the field is set `aria-invalid` or once the person has
 * left a field the browser finds wrong (`:user-invalid`, never on a form just opened). While
 * the field has the focus, the focus rule shows instead.
 */
export const underlineInvalid =
  "aria-invalid:not-focus-visible:border-destructive aria-invalid:not-focus-visible:shadow-[0_1px_0_0_var(--color-destructive)] user-invalid:not-focus-visible:border-destructive user-invalid:not-focus-visible:shadow-[0_1px_0_0_var(--color-destructive)] aria-invalid:not-focus-visible:not-disabled:hover:border-destructive user-invalid:not-focus-visible:not-disabled:hover:border-destructive"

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

export const halfCheckedFill =
  "data-[state=indeterminate]:bg-foreground data-[state=indeterminate]:text-background data-[state=indeterminate]:hover:bg-foreground"

/** Unchecked checkbox: kraft on hover */
export const uncheckedHover = "data-[state=unchecked]:hover:bg-muted"

/** Toggle buttons that are plain buttons with `aria-pressed` (the editor's toolbar) */
export const pressedFill =
  "aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:hover:bg-foreground aria-pressed:hover:text-background"

/** Current page in a pagination: Reka marks it with `aria-current="page"` */
export const currentPageFill =
  "aria-[current=page]:bg-foreground aria-[current=page]:text-background aria-[current=page]:hover:bg-foreground aria-[current=page]:hover:text-background"

export const tabList =
  "inline-flex h-10 items-center justify-center gap-0.5 rounded-md border border-foreground p-0.5 text-foreground"

export const tabTrigger = [
  "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-colors",
  clickable,
  focusRing,
  disabledState,
  ghostHover,
  activeFill,
  currentPageFill
].join(" ")

/*
 * Navigation links. NuxtLink sets `aria-current="page"` on the link to the page shown, and the
 * current link is marked by more than its colour: an underline in the navbar, a rule on the
 * left in the sidebar.
 */

/** Link inside a sentence: sea-green and underlined, as in rich text, ink on hover */
export const textLink = [
  "rounded-sm text-primary-strong underline underline-offset-4 hover:text-foreground",
  focusRing
].join(" ")

/** Navbar link: ink, underlined on hover and when current */
export const navLink =
  "rounded-sm text-foreground underline-offset-4 decoration-1 hover:underline aria-[current=page]:underline"

/** Sidebar menu link: faded ink, kraft on hover, the current page in ink with an ink rule */
export const sidebarLink =
  "border-l-2 border-transparent text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted-pressed active:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"

export const accordionRowTrigger =
  "size-auto min-h-9 min-w-0 flex-1 justify-start gap-2.5 border-transparent px-2 text-left"

export const choiceTile = [
  "relative flex h-full w-full flex-col items-start gap-1 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary",
  clickable,
  focusRing,
  disabledState
].join(" ")
