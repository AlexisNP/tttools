import type { RPGDate } from "@@/models/Date"
import {
  MOON_CYCLE_DECIMALS,
  moonPhases,
  type Moon,
  type MoonPhaseName,
  type MoonRounding
} from "@@/models/Moon"
import { rpgDateToDays } from "./days"
import type { CalendarFrame } from "./frame"

/** Where a moon is in its cycle on a day */
export interface MoonPhase {
  /** Index of the phase shown, in `moonPhases` (0: new moon, 4: full moon) */
  index: number
  name: MoonPhaseName
  /** Days since the last new moon, from 0 to the cycle (not included) */
  age: number
}

const ROUND: Record<MoonRounding, typeof Math.round> = {
  floor: Math.floor,
  round: Math.round,
  ceil: Math.ceil
}

/** Hundredths of a day: cycles have 2 decimals at most, so the math stays in whole numbers */
const SCALE = 10 ** MOON_CYCLE_DECIMALS

/**
 * The moon's phase on the day numbered `days` (see `rpgDateToDays`). Its age is its place in
 * the cycle, shifted by its `shift`; the phase is the age in eighths of the cycle, rounded by
 * the moon's rule, the 8th eighth being the next new moon.
 *
 * Whole hundredths keep exact boundaries (a cycle of 8 days makes day 4 exactly a full moon),
 * which floating-point remainders of 29.53 would not.
 */
export function moonPhaseAt(
  moon: Pick<Moon, "cycle" | "shift" | "rounding">,
  days: number
): MoonPhase {
  const cycle = Math.round(Number(moon.cycle) * SCALE)
  const shifted = (days + Number(moon.shift)) * SCALE
  const age = ((shifted % cycle) + cycle) % cycle

  const place = (age * moonPhases.length) / cycle
  const index = (ROUND[moon.rounding] ?? Math.round)(place) % moonPhases.length

  return { index, name: moonPhases[index]!, age: age / SCALE }
}

/** The moon's phase on `date` */
export function moonPhaseOn(
  moon: Pick<Moon, "cycle" | "shift" | "rounding">,
  date: RPGDate,
  frame: CalendarFrame
): MoonPhase {
  return moonPhaseAt(moon, rpgDateToDays(date, frame))
}
