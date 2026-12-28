import { eventChangesSchema, type EventChanges } from "@@/models/CalendarEvent"

export interface FormEventChanges {
  category: string
  visibility: "keep" | "public" | "hidden"
  place: "keep" | "change" | "remove"
  newPlace: string
}

export function toFormEventChanges(): FormEventChanges {
  return { category: "keep", visibility: "keep", place: "keep", newPlace: "" }
}

export function toEventChanges({
  category,
  visibility,
  place,
  newPlace
}: FormEventChanges): EventChanges {
  return {
    ...(category !== "keep" && { category: category === "none" ? null : Number(category) }),
    ...(visibility !== "keep" && { hidden: visibility === "hidden" }),
    ...(place !== "keep" && { location: place === "remove" ? null : newPlace.trim() })
  }
}

export function isValidFormEventChanges(form: FormEventChanges): boolean {
  return eventChangesSchema.safeParse(toEventChanges(form)).success
}
