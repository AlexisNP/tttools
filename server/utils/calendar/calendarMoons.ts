import type { SupabaseClient } from "@supabase/supabase-js"
import type { z } from "zod"
import { MOON_MAX, type moonSchema } from "@@/models/Moon"

/**
 * Columns of a moon as the app reads it (`Moon`), for Supabase selects. A calendar shows its
 * moons in id order, the order they were sent in; without `.order("id", { referencedTable:
 * "moons" })`, the database returns them in no set order (an updated row moves to the end).
 */
export const MOON_FIELDS = `
  id,
  name,
  cycle,
  shift,
  rounding,
  color,
  shadowColor:shadow_color,
  hidden
`

/** A moon as sent with its calendar */
export type MoonInput = z.infer<typeof moonSchema>

/** Database errors of update_calendar_moons, as request issues */
const MOON_ERRORS: Record<string, RequestIssue> = {
  same_moon_name: {
    path: ["moons"],
    code: "same_name",
    message: "Deux lunes ont le même nom."
  },
  too_many_moons: {
    path: ["moons"],
    code: "too_many_moons",
    message: `Un calendrier a au plus ${MOON_MAX} lunes.`
  }
}

/**
 * Replaces a calendar's moons with `moons`, shown in that order. The request schema has checked
 * them (`postCalendarSchema`); the database checks them again.
 */
export async function saveCalendarMoons(
  client: SupabaseClient,
  calendarId: number,
  moons: MoonInput[]
) {
  const { error } = await client.rpc("update_calendar_moons", {
    target_calendar: calendarId,
    new_moons: toMoonRows(moons)
  })

  if (error) throw moonsError(error.message) ?? unknownError()
}

export function toMoonRows(moons: MoonInput[]) {
  return moons.map((moon) => ({
    name: moon.name,
    cycle: moon.cycle,
    shift: moon.shift,
    rounding: moon.rounding,
    color: moon.color,
    shadowColor: moon.shadowColor,
    hidden: moon.hidden
  }))
}

export function moonsError(databaseMessage: string) {
  const issue = MOON_ERRORS[databaseMessage]
  return issue && validationError([issue], "Les lunes du calendrier ne sont pas valides.")
}
