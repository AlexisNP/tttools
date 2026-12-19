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
    id: "no-warning-token",
    title: "No warning colour in the theme",
    detail:
      "Warnings pick amber by hand: `border-amber-500/60` boxes, `text-amber-500` icons, a `bg-amber-500` count badge.",
    places: [
      "app/components/calendar/form/Update.vue:547",
      "app/components/calendar/form/Update.vue:555",
      "app/components/calendar/form/Update.vue:588",
      "app/components/calendar/form/Update.vue:624",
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
      "Badges in `bg-gray-300` / `bg-gray-400` with `dark:bg-gray-800`; `border-white` rules; the shortcut key in `bg-slate-100`, light in both modes.",
    places: [
      "app/components/calendar/event/Card.vue:95",
      "app/components/calendar/event/Card.vue:104",
      "app/components/calendar/event/Card.vue:114",
      "app/components/calendar/event/Details.vue:186",
      "app/components/calendar/event/Details.vue:195",
      "app/components/calendar/event/Details.vue:220",
      "app/components/calendar/search/lists/CharacterCallout.vue:82",
      "app/components/ui/button/Button.vue:30"
    ],
    group: "tokens"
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
    id: "trap-focus",
    title: "Dialogs pass an attribute nothing takes",
    detail:
      '`:trap-focus="true"` is no prop of the dialog contents: it reaches the portal, and Vue warns of an extraneous attribute on every calendar page.',
    places: [
      "app/components/calendar/state/monthly/Layout.vue:272",
      "app/components/calendar/dialog/CreateEvent.vue:68",
      "app/components/calendar/dialog/UpdateEvent.vue:27",
      "app/components/calendar/dialog/DeleteEvent.vue:29",
      "app/components/calendar/dialog/QuickCreateEvent.vue:44",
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

  // Chrome
  {
    id: "sidebar-menu",
    title: "The desktop sidebar has no menu",
    detail:
      "`<!-- <SidebarMenu /> -->`: the sidebar holds only the account button, and the menu only shows in the phone sheet.",
    places: ["app/components/global/sidebar/Sidebar.vue:33"],
    group: "chrome"
  },

  // Icons
  {
    id: "icon-sizes",
    title: "Seven icon sizes in the controls",
    detail:
      '14, 15, 16, 17, 18, 20 and 24 px; `size="15"` and `size="17"` only appear a few times.',
    places: [
      "app/components/world/PreviewCard.vue:62",
      "app/components/world/PreviewCard.vue:75",
      "app/components/calendar/input/LeapRules.vue:180",
      "app/components/calendar/input/MonthList.vue:149",
      "app/components/calendar/input/Weeks.vue:138",
      "app/pages/my/worlds/[id].vue:147"
    ],
    group: "icons"
  }
]
