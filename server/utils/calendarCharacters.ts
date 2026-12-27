import type { SupabaseClient } from "@supabase/supabase-js"
import type { H3Event } from "h3"
import { serverSupabaseUser } from "#supabase/server"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarCharacter } from "@@/models/Characters"

const CALENDAR_CHARACTER_FIELDS = `
  id,
  shortId:short_id,
  name,
  description,
  hidden,
  birth,
  death,
  portraitPath:portrait_path
`

type StoredCalendarCharacter = CalendarCharacter & Pick<StoredCharacter, "hiddenDates">

export async function calendarCharacters(
  event: H3Event,
  client: SupabaseClient,
  calendar: Pick<Calendar, "id" | "world">
): Promise<CalendarCharacter[]> {
  const user = await serverSupabaseUser(event)
  const isGm = Boolean(user && user.sub === calendar.world?.gmId)
  const reader = isGm ? client : visitorSupabaseClient(event)
  const fields = isGm
    ? `${CALENDAR_CHARACTER_FIELDS}, moderation, ${HIDDEN_DATES_FIELDS}`
    : CALENDAR_CHARACTER_FIELDS

  const characters = await allRows<StoredCalendarCharacter>((from, to) =>
    reader
      .from("characters")
      .select(fields, { count: "exact" })
      .eq("calendar_id", calendar.id!)
      .order("id")
      .range(from, to)
      .overrideTypes<StoredCalendarCharacter[], { merge: false }>()
  )
  return characters.map(withHiddenDates).filter(({ birth, death }) => birth || death)
}
