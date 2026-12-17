/**
 * What the kit showed to be inconsistent, wrong or missing in the app's look, for the restyle
 * (phase 3 of the UI redesign) to settle group by group. Nothing here is fixed by the kit.
 *
 * Each `places` entry is a `file:line` from the repository root, and its line holds at least one
 * of the names in backticks in `detail`: `test/unit/kit/incoherences.spec.ts` checks it, so that
 * the list follows the code as it moves.
 */
export interface Incoherence {
  id: string
  title: string
  detail: string
  places: string[]
  group: IncoherenceGroup
}

export const INCOHERENCE_GROUPS = [
  "tokens",
  "actions",
  "fields",
  "feedback",
  "overlays",
  "calendar",
  "cards",
  "chrome",
  "icons",
  "type",
  "a11y"
] as const

export type IncoherenceGroup = (typeof INCOHERENCE_GROUPS)[number]

export const INCOHERENCES: Incoherence[] = [
  // Tokens
  {
    id: "ring-contrast",
    title: "The focus ring is too faint in light mode",
    detail:
      "`--ring` is `--accent` (amber), 2.08:1 on the light background, under the 3:1 the comment on `--accent` claims.",
    places: ["app/assets/theme.css:28", "app/assets/theme.css:41"],
    group: "tokens"
  },
  {
    id: "destructive-contrast",
    title: "Red text and red fills are under 4.5:1",
    detail:
      "`--destructive-foreground` on `--destructive` is 3.28:1 in light mode; `--destructive` text on the background is 3.44:1 (light) and 3.69:1 (dark).",
    places: ["app/assets/theme.css:33", "app/assets/theme.css:34", "app/assets/theme.css:74"],
    group: "tokens"
  },
  {
    id: "border-contrast",
    title: "Field borders barely show",
    detail:
      "`--input` and `--border` on the background are 1.23:1 (light), 1.98:1 and 1.69:1 (dark), where a border is the only thing showing a field.",
    places: [
      "app/assets/theme.css:15",
      "app/assets/theme.css:16",
      "app/assets/theme.css:60",
      "app/assets/theme.css:61"
    ],
    group: "tokens"
  },
  {
    id: "no-warning-token",
    title: "No warning colour in the theme",
    detail:
      "Warnings pick amber by hand: `border-amber-500/60` boxes, `text-amber-500` icons, a `bg-amber-500` count badge.",
    places: [
      "app/components/calendar/form/Update.vue:560",
      "app/components/calendar/form/Update.vue:568",
      "app/components/calendar/form/Update.vue:601",
      "app/components/calendar/form/Update.vue:637",
      "app/components/calendar/orphans/EventCard.vue:61",
      "app/components/calendar/OrphansCTA.vue:27"
    ],
    group: "tokens"
  },
  {
    id: "success-text",
    title: "Success text ignores the success colour",
    detail: "The login form's confirmation is `text-emerald-600`, while toasts use `--success`.",
    places: ["app/components/global/user/EmailLogin.vue:49"],
    group: "tokens"
  },
  {
    id: "off-token-greys",
    title: "Greys picked outside the theme",
    detail:
      "Badges in `bg-gray-300` / `bg-gray-400` with `dark:bg-gray-800`; day labels in `text-slate-500`; today in `dark:bg-slate-700`; panels in `bg-slate-200` with no dark variant; slate hovers on the add card; `border-white` rules; the shortcut key in `bg-slate-100`, light in both modes.",
    places: [
      "app/components/calendar/event/Card.vue:95",
      "app/components/calendar/event/Card.vue:104",
      "app/components/calendar/event/Card.vue:114",
      "app/components/calendar/event/Details.vue:186",
      "app/components/calendar/event/Details.vue:195",
      "app/components/calendar/event/Details.vue:220",
      "app/components/calendar/state/monthly/DayTile.vue:98",
      "app/components/calendar/state/monthly/DayTile.vue:113",
      "app/components/calendar/state/monthly/Layout.vue:198",
      "app/components/calendar/state/monthly/Layout.vue:205",
      "app/components/calendar/input/LeapRules.vue:105",
      "app/components/calendar/input/MonthList.vue:184",
      "app/components/calendar/input/Weeks.vue:152",
      "app/components/global/card/Add.vue:13",
      "app/components/calendar/search/lists/CharacterCallout.vue:82",
      "app/components/ui/button/Button.vue:30"
    ],
    group: "tokens"
  },
  {
    id: "root-colour-variables",
    title: "Hand-written CSS reads colours fixed on the root",
    detail:
      "`_colors.css` and scoped styles read Tailwind's variables such as `var(--color-foreground)`, which take their values on the root: a `.dark` element inside a light page does not change them. The app only sets the mode on the root, so nothing shows it; the kit's dark copies declare them again.",
    places: ["app/assets/_colors.css:128", "app/assets/_colors.css:135"],
    group: "tokens"
  },

  // Actions
  {
    id: "no-pressed-style",
    title: "Nothing looks pressed",
    detail:
      "Every hover style (`hover:bg-primary/70`, `hover:bg-primary`, `hover:bg-primary/40`) has no `active:` counterpart: the kit's active column always equals the default one.",
    places: [
      "app/lib/interactive.ts:26",
      "app/lib/interactive.ts:29",
      "app/lib/interactive.ts:32",
      "app/lib/interactive.ts:35"
    ],
    group: "actions"
  },
  {
    id: "hover-tint",
    title: "The same hover is lighter in light mode and darker in dark mode",
    detail:
      "Hovers are `bg-primary/70` over the background: over white it pales the green, over black it darkens it.",
    places: ["app/lib/interactive.ts:26", "app/lib/interactive.ts:35"],
    group: "actions"
  },
  {
    id: "gradient-button",
    title: "A Button variant used once",
    detail:
      'The `gradient` variant only serves the quick event dialog\'s trigger (`variant="gradient"`).',
    places: [
      "app/components/ui/button/index.ts:33",
      "app/components/calendar/dialog/QuickCreateEvent.vue:31"
    ],
    group: "actions"
  },

  // Fields
  {
    id: "error-text",
    title: "Field errors in three styles",
    detail:
      "`text-sm text-destructive` in most forms, `text-xs text-destructive` in the sidebar math tab and the login form, `text-red-500` in the event forms.",
    places: [
      "app/components/calendar/input/Seasons.vue:147",
      "app/components/calendar/input/Categories.vue:78",
      "app/components/calendar/input/LeapRules.vue:196",
      "app/components/world/input/Banner.vue:132",
      "app/components/calendar/sidebar/MathTab.vue:151",
      "app/components/global/user/EmailLogin.vue:61",
      "app/components/calendar/form/CreateEvent.vue:180",
      "app/components/calendar/form/UpdateEvent.vue:202",
      "app/components/calendar/form/DeleteEvent.vue:58"
    ],
    group: "fields"
  },
  {
    id: "invalid-border",
    title: "Wrong fields bordered in three styles, and no invalid state in UiInput",
    detail:
      "`border-destructive` set by hand, `border-red-600`, `invalid:border-red-600` or `invalid:border-destructive` from the browser's own check, and a `ring-red-600` ring around a whole leap rule.",
    places: [
      "app/components/calendar/input/AccordionList.vue:144",
      "app/components/calendar/input/EraDate.vue:77",
      "app/components/calendar/input/Eras.vue:152",
      "app/components/calendar/input/SeasonStart.vue:84",
      "app/components/calendar/input/MonthList.vue:126",
      "app/components/calendar/input/Weeks.vue:127",
      "app/components/calendar/input/MonthList.vue:139",
      "app/components/calendar/input/TodaySelect.vue:91",
      "app/components/calendar/input/TodaySelect.vue:132",
      "app/components/calendar/input/LeapRules.vue:106"
    ],
    group: "fields"
  },
  {
    id: "invalid-border-hover",
    title: "A wrong field loses its red border on hover",
    detail:
      "`enabled:hover:border-primary` (`fieldHover`) wins over `border-destructive` and `border-red-600`: the kit's hover column shows green borders on every row.",
    places: ["app/lib/interactive.ts:43"],
    group: "fields"
  },
  {
    id: "underlined-title-field",
    title: "The underlined title field, copied with drift",
    detail:
      "Copies differ in their border (`border-b` / `border-b-[1px]`), padding (`py-1` / `py-2`) and size (`text-sm` / `text-lg` / `text-xl`).",
    places: [
      "app/components/calendar/form/CreateEvent.vue:77",
      "app/components/calendar/form/CreateEvent.vue:146",
      "app/components/calendar/form/UpdateEvent.vue:94",
      "app/components/calendar/form/UpdateEvent.vue:167",
      "app/components/calendar/form/Create.vue:256",
      "app/components/calendar/form/Update.vue:458",
      "app/components/world/form/Create.vue:80",
      "app/components/world/form/Update.vue:141",
      "app/components/global/input/Editor.vue:329"
    ],
    group: "fields"
  },
  {
    id: "disabled-checkbox",
    title: "An unchecked disabled checkbox almost disappears",
    detail:
      "Its only mark is a `border-primary` border, at `disabled:opacity-50` on white in light mode.",
    places: ["app/components/ui/checkbox/Checkbox.vue:26", "app/lib/interactive.ts:21"],
    group: "fields"
  },
  {
    id: "editor-toolbar",
    title: "The rich text toolbar does not wrap",
    detail:
      "Its row is `flex gap-1.5`: under about 360 px it overflows onto what is beside or below it (the event form on phones).",
    places: ["app/components/global/input/Editor.vue:45"],
    group: "fields"
  },

  // Feedback
  {
    id: "error-card",
    title: "The error card is rose, not destructive, and empty without its slots",
    detail:
      "`bg-rose-50` and `border-rose-200` instead of the `--destructive` colour; without its `$slots` it is a bare tinted box.",
    places: [
      "app/components/global/card/Error.vue:7",
      "app/components/global/card/Error.vue:9",
      "app/components/global/card/Error.vue:18"
    ],
    group: "feedback"
  },
  {
    id: "loading-card-random",
    title: "The loading card draws random widths",
    detail:
      "Its lines take `Math.random()` widths in the template: the server and the browser draw different ones, and Vue warns of a hydration mismatch where it is server-rendered (explore, dashboard, world page).",
    places: ["app/components/global/card/Loading.vue:19"],
    group: "feedback"
  },
  {
    id: "toast-limit",
    title: "Only three toasts at a time",
    detail: "`TOAST_LIMIT = 3`: a fourth toast pushes the oldest out before its delay ends.",
    places: ["app/components/ui/toast/use-toast.ts:5"],
    group: "feedback"
  },

  // Overlays
  {
    id: "scrim",
    title: "Two scrim strengths",
    detail: "Dialogs darken the page with `bg-black/60`, the sheet with `bg-black/70`.",
    places: [
      "app/components/ui/dialog/DialogContent.vue:31",
      "app/components/ui/alert-dialog/AlertDialogContent.vue:28",
      "app/components/ui/sheet/SheetOverlay.vue:18"
    ],
    group: "overlays"
  },
  {
    id: "sheet-title",
    title: "The phone sidebar sheet has no title",
    detail:
      "An empty `<UiSheetHeader />` and no `UiSheetTitle` or description: Reka warns on each opening, and screen readers announce an unnamed dialog.",
    places: ["app/components/global/sidebar/Sidebar.vue:50"],
    group: "overlays"
  },
  {
    id: "trap-focus",
    title: "Dialogs pass an attribute nothing takes",
    detail:
      '`:trap-focus="true"` is no prop of the dialog contents: it reaches the portal, and Vue warns of an extraneous attribute on every calendar page.',
    places: [
      "app/components/calendar/state/monthly/Layout.vue:268",
      "app/components/calendar/dialog/CreateEvent.vue:68",
      "app/components/calendar/dialog/UpdateEvent.vue:27",
      "app/components/calendar/dialog/DeleteEvent.vue:29",
      "app/components/calendar/dialog/QuickCreateEvent.vue:46",
      "app/components/calendar/dialog/Delete.vue:64",
      "app/components/world/dialog/Delete.vue:60"
    ],
    group: "overlays"
  },
  {
    id: "unused-parts",
    title: "Primitive parts nothing uses",
    detail:
      "`CommandDialog`, `CommandSeparator`, `CommandShortcut`, `DialogClose`, `DialogScrollContent`, `DropdownMenuArrow`, `DropdownMenuRadioGroup`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioItem`, `DropdownMenuShortcut`, `SheetTitle`, `SheetFooter`, `ToastAction`, `BreadcrumbEllipsis`, `CardDescription`, `SelectLabel`, `SelectSeparator`: delete them, or use them in the restyle.",
    places: [
      "app/components/ui/command/index.ts:4",
      "app/components/ui/command/index.ts:10",
      "app/components/ui/command/index.ts:11",
      "app/components/ui/dialog/index.ts:2",
      "app/components/ui/dialog/index.ts:8",
      "app/components/ui/dropdown-menu/index.ts:4",
      "app/components/ui/dropdown-menu/index.ts:8",
      "app/components/ui/dropdown-menu/index.ts:10",
      "app/components/ui/dropdown-menu/index.ts:11",
      "app/components/ui/dropdown-menu/index.ts:12",
      "app/components/ui/sheet/index.ts:5",
      "app/components/ui/sheet/index.ts:7",
      "app/components/ui/toast/index.ts:9",
      "app/components/ui/breadcrumb/index.ts:2",
      "app/components/ui/card/index.ts:4",
      "app/components/ui/select/index.ts:8",
      "app/components/ui/select/index.ts:9"
    ],
    group: "overlays"
  },

  // Calendar
  {
    id: "event-tile-contrast",
    title: "Some event colours are under 4.5:1",
    detail:
      "White text on `--color-green-600` (3.22:1), `--color-emerald-600` (3.65), `--color-teal-600` (3.67), `--color-cyan-600` (3.62) and `--color-sky-600` (4.02).",
    places: [
      "app/assets/_colors.css:18",
      "app/assets/_colors.css:21",
      "app/assets/_colors.css:24",
      "app/assets/_colors.css:27",
      "app/assets/_colors.css:30"
    ],
    group: "calendar"
  },

  // Chrome
  {
    id: "sidebar-menu",
    title: "The desktop sidebar has no menu",
    detail:
      "`<!-- <SidebarMenu /> -->`: the sidebar holds only the account button, and the menu only shows in the phone sheet.",
    places: ["app/components/global/sidebar/Sidebar.vue:37"],
    group: "chrome"
  },
  {
    id: "heading-h3",
    title: "Heading's last level breaks its chain",
    detail:
      "`h3` uses `v-if=\"level === 'h3'\"` where the other levels use `v-else-if` (harmless today).",
    places: ["app/components/global/Heading.vue:23"],
    group: "chrome"
  },

  // Icons
  {
    id: "icon-sizes",
    title: "Seven icon sizes in the controls",
    detail:
      '14, 15, 16, 17, 18, 20 and 24 px; `size="15"` and `size="17"` only appear a few times.',
    places: [
      "app/components/world/PreviewCard.vue:72",
      "app/components/world/PreviewCard.vue:85",
      "app/components/calendar/input/LeapRules.vue:170",
      "app/components/calendar/input/MonthList.vue:150",
      "app/components/calendar/input/Weeks.vue:138",
      "app/pages/my/worlds/[id].vue:147"
    ],
    group: "icons"
  },

  // Type
  {
    id: "no-font",
    title: "No font set",
    detail:
      'The theme keeps Tailwind\'s default system font stack: `@import "tailwindcss"` and nothing sets `--font-sans`.',
    places: ["app/assets/main.css:1"],
    group: "type"
  },
  {
    id: "rich-text-styles",
    title: "Two rich text styles, one of them half broken",
    detail:
      "`.content` (`_content.css`) is for static pages, `.content-editor` for descriptions. `.content-editor` lives in an unscoped style of the editor, so it only exists once the editor's code has loaded, and it reads variables defined nowhere: `var(--purple-light)`, `var(--black)`, `var(--white)`, `var(--gray-3)`.",
    places: [
      "app/assets/_content.css:1",
      "app/components/global/input/Editor.vue:336",
      "app/components/global/input/Editor.vue:392",
      "app/components/global/input/Editor.vue:394",
      "app/components/global/input/Editor.vue:402",
      "app/components/global/input/Editor.vue:416"
    ],
    group: "type"
  },

  // Accessibility: what axe finds on the kit (`known-issue` on the specimens, see knownIssues.ts)
  {
    id: "a11y-destructive-fill",
    title: "Red buttons and badges fail axe's contrast check",
    detail:
      "`text-destructive-foreground` on `bg-destructive` (3.28:1 in light mode, 3:1 on hover): the destructive Button, the outline-destructive Button on hover, the destructive Badge. The colours are `destructive-contrast`.",
    places: [
      "app/components/ui/button/index.ts:25",
      "app/components/ui/button/index.ts:29",
      "app/components/ui/badge/index.ts:14"
    ],
    group: "a11y"
  },
  {
    id: "a11y-destructive-text",
    title: "Red text fails axe's contrast check",
    detail:
      "`text-destructive` on the background (3.43:1 light, 3.68:1 dark) in destructive menu items and field errors, and `text-red-500` (3.8:1) in the event forms. The colours are `destructive-contrast`, the styles `error-text`.",
    places: [
      "app/lib/interactive.ts:67",
      "app/components/calendar/input/Categories.vue:78",
      "app/components/calendar/form/CreateEvent.vue:180"
    ],
    group: "a11y"
  },
  {
    id: "a11y-event-tile-hover",
    title: "A hovered event tile loses its contrast",
    detail:
      "The hover mixes the page background into the tile (`var(--bg-color) 70%`) and keeps the text colour: white on light sky or stone, 2.7:1 in light mode; dark text on darkened red, 2.7:1 in dark mode.",
    places: ["app/assets/_colors.css:157", "app/assets/_colors.css:166"],
    group: "a11y"
  },
  {
    id: "a11y-panel-fields",
    title: "Fields in the slate panels are unreadable in dark mode",
    detail:
      "The panels set `text-slate-900` with no dark variant: their fields inherit it on their own dark background (1.09:1). The panels' colours are `off-token-greys`.",
    places: [
      "app/components/calendar/input/LeapRules.vue:105",
      "app/components/calendar/input/Weeks.vue:152",
      "app/components/calendar/input/MonthList.vue:184"
    ],
    group: "a11y"
  }
]
