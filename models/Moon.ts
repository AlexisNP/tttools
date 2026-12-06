import { z } from "zod"

/**
 * A moon of a calendar, going through its phases on a cycle of days. Every calendar day moves
 * it one day further in its cycle: leap days count, days an era removes do not (they never
 * happen, like their weekdays). A hidden moon is the GM's own: viewers do not see it.
 */
export interface Moon {
  /** Stored moons have one; it is not sent back, as a calendar's moons are replaced together */
  id?: number
  name: string
  /** Days from a new moon to the next, at least 1, with up to 2 decimals (29.53) */
  cycle: number
  /**
   * Whole days the cycle is ahead: with 0, day 1 of the first month of year 0 is a new moon;
   * with 3, the moon is 3 days into its cycle that day. Negative values put it behind.
   */
  shift: number
  /** How the moon's place in its cycle becomes one of the phases shown (see `moonRoundings`) */
  rounding: MoonRounding
  /** Colour of the lit part, as "#rrggbb" */
  color: string
  /** Colour of the dark part, as "#rrggbb" */
  shadowColor: string
  /** Whether viewers do not see the moon; the GM still does */
  hidden: boolean
}

/**
 * The phases shown, in cycle order from the new moon, as moon emoji draw them. A moon's place
 * in its cycle (0 to 8, not included) becomes one of them by its rounding rule: with "floor",
 * 0.7 is the new moon and 3.2 the waxing gibbous; with "round", 7.6 is the new moon again.
 */
export const moonPhases = [
  "new",
  "waxingCrescent",
  "firstQuarter",
  "waxingGibbous",
  "full",
  "waningGibbous",
  "lastQuarter",
  "waningCrescent"
] as const

export type MoonPhaseName = (typeof moonPhases)[number]

export const moonRoundings = ["floor", "round", "ceil"] as const

export type MoonRounding = (typeof moonRoundings)[number]

export const MOON_MAX = 12
export const MOON_NAME_MAX = 64
export const MOON_CYCLE_MIN = 1
export const MOON_CYCLE_MAX = 100_000
/** Cycles are kept to hundredths of a day */
export const MOON_CYCLE_DECIMALS = 2
/** A shift past a cycle is the same as a smaller one: this only keeps numbers sane */
export const MOON_SHIFT_MAX = MOON_CYCLE_MAX
export const MOON_DEFAULT_COLOR = "#fefce8"
export const MOON_DEFAULT_SHADOW_COLOR = "#334155"

/**
 * Colours of new moons, lit part and shadow, one pair per moon a calendar may have: the forms
 * give each new moon the first pair no moon has yet (see `newFormMoon`), the random calendar
 * template draws from them, so moons tell apart at a glance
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

/** A colour as "#rrggbb", stored in lower case */
export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .transform((color) => color.toLowerCase())

/** Whether `value` has no more than `MOON_CYCLE_DECIMALS` decimals (29.53 is 2952.999… × 100) */
function hasCycleDecimals(value: number): boolean {
  const scaled = value * 10 ** MOON_CYCLE_DECIMALS
  return Math.abs(scaled - Math.round(scaled)) < 1e-6
}

/** A moon as sent with its calendar, without its id (the calendar's moons are replaced) */
export const moonSchema = z.object({
  name: z.string().trim().min(1).max(MOON_NAME_MAX),
  cycle: z
    .number()
    .min(MOON_CYCLE_MIN)
    .max(MOON_CYCLE_MAX)
    .refine(hasCycleDecimals, `A cycle has at most ${MOON_CYCLE_DECIMALS} decimals`),
  shift: z.number().int().min(-MOON_SHIFT_MAX).max(MOON_SHIFT_MAX).default(0),
  rounding: z.enum(moonRoundings).default("round"),
  color: hexColorSchema.default(MOON_DEFAULT_COLOR),
  shadowColor: hexColorSchema.default(MOON_DEFAULT_SHADOW_COLOR),
  hidden: z.boolean().default(false)
})

export interface MoonIssue {
  code: "same_name"
  /** Index of the moon, in the list as given */
  moon: number
  field: "name"
}

/** A moon name as compared: trimmed, ignoring case */
export function moonNameKey(name: string): string {
  return name.trim().toLocaleLowerCase()
}

/**
 * What keeps moons from being saved together: two with the same name (trimmed, ignoring case).
 * Each moon after the first of a pair gets the issue.
 */
export function moonIssues(moons: Pick<Moon, "name">[]): MoonIssue[] {
  const issues: MoonIssue[] = []
  const names = new Set<string>()

  moons.forEach((moon, index) => {
    const name = moonNameKey(moon.name)
    if (name && names.has(name)) issues.push({ code: "same_name", moon: index, field: "name" })
    names.add(name)
  })

  return issues
}
