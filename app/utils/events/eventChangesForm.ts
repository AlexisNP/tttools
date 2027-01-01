import { eventChangesSchema, type EventChanges } from "@@/models/CalendarEvent"
import { dateShiftSchema, type DateShift, type DateShiftUnit } from "@@/models/Date"
import { toCategoryChanges, type CategoryChangeMap } from "~/utils/category/categoryChanges"

export interface FormEventChanges {
  categories: CategoryChangeMap
  dates: "keep" | "later" | "earlier"
  amount: string
  unit: DateShiftUnit
  visibility: "keep" | "public" | "hidden"
  place: "keep" | "change" | "remove"
  newPlace: string
}

export function toFormEventChanges(): FormEventChanges {
  return {
    categories: new Map(),
    dates: "keep",
    amount: "1",
    unit: "days",
    visibility: "keep",
    place: "keep",
    newPlace: ""
  }
}

export function toDateShift({
  dates,
  amount,
  unit
}: Pick<FormEventChanges, "dates" | "amount" | "unit">): DateShift | null {
  const size = Number(amount)
  if (dates === "keep" || !(size > 0)) return null
  const parsed = dateShiftSchema.safeParse({ amount: dates === "earlier" ? -size : size, unit })
  return parsed.success ? parsed.data : null
}

export function toEventChanges(form: FormEventChanges): EventChanges {
  const { categories, visibility, place, newPlace } = form
  const shift = toDateShift(form)
  return {
    ...toCategoryChanges(categories),
    ...(shift && { shift }),
    ...(visibility !== "keep" && { hidden: visibility === "hidden" }),
    ...(place !== "keep" && { location: place === "remove" ? null : newPlace.trim() })
  }
}

export function isValidFormEventChanges(form: FormEventChanges): boolean {
  if (form.dates !== "keep" && !toDateShift(form)) return false
  return eventChangesSchema.safeParse(toEventChanges(form)).success
}
