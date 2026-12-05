import type { RPGDate } from "@@/models/Date"
import {
  MOON_DEFAULT_COLOR,
  MOON_DEFAULT_SHADOW_COLOR,
  MOON_MAX,
  moonIssues,
  moonSchema,
  type Moon,
  type MoonIssue,
  type MoonRounding
} from "@@/models/Moon"
import {
  daysToRPGDate,
  moonPhaseAt,
  moonPhaseStarts,
  rpgDateToDays,
  type CalendarFrame,
  type MoonPhase
} from "#shared/utils/calendar"

/**
 * A moon as the calendar forms edit it. Number fields hold what was typed: a number, or "" once
 * emptied (Vue gives number inputs' values as numbers when it can).
 */
export interface FormMoon {
  name: string
  cycle: number | string
  shift: number | string
  rounding: MoonRounding
  color: string
  shadowColor: string
  hidden: boolean
}

/** A moon as the API takes it (it has no id: a calendar's moons are replaced together) */
export type MoonBody = Omit<Moon, "id">

/** Cycle of a new moon, in days: about a month */
export const NEW_MOON_CYCLE = 30

/**
 * Colours of new moons, lit part and shadow: each new moon takes the first pair whose lit colour
 * no moon has yet, so moons tell apart at a glance. One pair per moon a calendar may have.
 */
export const MOON_COLORS: [color: string, shadowColor: string][] = [
  [MOON_DEFAULT_COLOR, MOON_DEFAULT_SHADOW_COLOR],
  ["#ddd6fe", "#3b2f7a"],
  ["#fecaca", "#7f1d1d"],
  ["#bae6fd", "#0c4a6e"],
  ["#d9f99d", "#365314"],
  ["#fed7aa", "#7c2d12"],
  ["#f5d0fe", "#701a75"],
  ["#99f6e4", "#134e4a"],
  ["#fde68a", "#78350f"],
  ["#fbcfe8", "#831843"],
  ["#c7d2fe", "#312e81"],
  ["#e7e5e4", "#44403c"]
]

/** A typed number: "" (an emptied field) is no number, unlike Number("") */
function typedNumber(value: number | string): number {
  return value === "" ? NaN : Number(value)
}

/** Stored moons as the forms edit them, in the order they are shown */
export function toFormMoons(moons: Moon[]): FormMoon[] {
  return moons.map((moon) => ({
    name: moon.name,
    cycle: Number(moon.cycle),
    shift: Number(moon.shift),
    rounding: moon.rounding,
    color: moon.color,
    shadowColor: moon.shadowColor,
    hidden: moon.hidden
  }))
}

/** A form's moon as the API takes it: name trimmed, numbers as numbers */
export function toMoon(moon: FormMoon): MoonBody {
  return {
    name: moon.name.trim(),
    cycle: typedNumber(moon.cycle),
    shift: typedNumber(moon.shift),
    rounding: moon.rounding,
    color: moon.color,
    shadowColor: moon.shadowColor,
    hidden: moon.hidden
  }
}

/** The forms' moons as the API takes them, in the forms' order */
export function toMoons(moons: FormMoon[]): MoonBody[] {
  return moons.map(toMoon)
}

/**
 * Whether a moon's own fields can be saved: a name of 1 to 64 characters once trimmed, a cycle
 * of 1 to 100000 days with 2 decimals at most, a whole shift and "#rrggbb" colours
 */
export function isValidFormMoon(moon: FormMoon): boolean {
  return moonSchema.safeParse(toMoon(moon)).success
}

/** Names used twice (trimmed, ignoring case), pointing to the forms' moons */
export function formMoonIssues(moons: FormMoon[]): MoonIssue[] {
  return moonIssues(moons)
}

/** Whether the moons can be saved together */
export function areValidFormMoons(moons: FormMoon[]): boolean {
  return moons.length <= MOON_MAX && moons.every(isValidFormMoon) && !formMoonIssues(moons).length
}

/** A new public moon named `name`, in colours no moon has yet (else the first ones) */
export function newFormMoon(name: string, moons: FormMoon[]): FormMoon {
  const used = new Set(moons.map((moon) => moon.color.toLowerCase()))
  const [color, shadowColor] = MOON_COLORS.find(([color]) => !used.has(color)) ?? MOON_COLORS[0]!
  return {
    name: name.trim(),
    cycle: NEW_MOON_CYCLE,
    shift: 0,
    rounding: "round",
    color,
    shadowColor,
    hidden: false
  }
}

/** A phase shown, and the date it is first shown on */
export interface MoonPreviewPhase {
  date: RPGDate
  phase: MoonPhase
}

/** What a moon looks like from today on, for the forms' preview */
export interface MoonPreview {
  /** Today's phase, then each other phase in the order the moon enters them, once each */
  phases: MoonPreviewPhase[]
  /** The next day the moon becomes full, after today; none when its cycle skips the full moon */
  nextFull?: RPGDate
}

/**
 * The moon's phases over the cycle starting today, and its next full moon, in the calendar
 * `frame`. Only for a moon whose fields are valid (see `isValidFormMoon`).
 */
export function moonPreview(moon: FormMoon, today: RPGDate, frame: CalendarFrame): MoonPreview {
  const body = toMoon(moon)
  const from = rpgDateToDays(today, frame)
  const todayPhase = moonPhaseAt(body, from)

  // Over a cycle and a day, the moon enters every phase it shows, the full moon included
  const starts = moonPhaseStarts(body, from, from + Math.ceil(body.cycle) + 1)
  const phases: MoonPreviewPhase[] = [{ date: today, phase: todayPhase }]
  for (const { days, phase } of starts) {
    if (phases.some((shown) => shown.phase.index === phase.index)) break
    phases.push({ date: daysToRPGDate(days, frame), phase })
  }

  const full = starts.find(({ phase }) => phase.name === "full")
  return { phases, nextFull: full && daysToRPGDate(full.days, frame) }
}
