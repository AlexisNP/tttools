import { z } from "zod"

export interface RPGDate {
  day: number
  month: number
  year: number
}

export type RPGDateOrder = "asc" | "desc"

export const dateSchema = z.object({
  day: z.number().int().positive(),
  month: z.number().int(),
  year: z.number().int()
})

/** What a date can be moved by, in the sidebar's relative math (see `shiftDate`) */
export const dateShiftUnits = ["days", "weeks", "months", "years"] as const
export type DateShiftUnit = (typeof dateShiftUnits)[number]

/**
 * Most units a date can be moved by at once, either way: a million years is already far past
 * any campaign, and this only keeps numbers sane
 */
export const DATE_SHIFT_MAX = 1_000_000

/** A move of a date by a whole number of units, forwards (positive) or backwards (negative) */
export interface DateShift {
  amount: number
  unit: DateShiftUnit
}

export const dateShiftSchema = z.object({
  amount: z.number().int().min(-DATE_SHIFT_MAX).max(DATE_SHIFT_MAX),
  unit: z.enum(dateShiftUnits)
})
