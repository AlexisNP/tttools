import type { SupabaseClient } from "@supabase/supabase-js"
import type { H3Event } from "h3"
import { serverSupabaseUser } from "#supabase/server"
import { mentionedIds, withoutMentions } from "#shared/utils/mentions"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarCharacter } from "@@/models/Characters"

const CALENDAR_CHARACTER_FIELDS = `
  id,
  shortId:short_id,
  name,
  pronouns,
  description,
  hidden,
  birth,
  death,
  portraitPath:portrait_path,
  ${CHARACTER_CATEGORIES}
`

type StoredCalendarCharacter = CalendarCharacter & Pick<StoredCharacter, "hiddenDates">

async function characterReader(
  event: H3Event,
  client: SupabaseClient,
  calendar: Pick<Calendar, "world">
) {
  const user = await serverSupabaseUser(event)
  const isGm = Boolean(user && user.sub === calendar.world?.gmId)
  return {
    isGm,
    reader: isGm ? client : visitorSupabaseClient(event),
    fields: isGm
      ? `${CALENDAR_CHARACTER_FIELDS}, moderation, ${HIDDEN_DATES_FIELDS}`
      : CALENDAR_CHARACTER_FIELDS
  }
}

export async function calendarCharacters(
  event: H3Event,
  client: SupabaseClient,
  calendar: Pick<Calendar, "id" | "world">
): Promise<CalendarCharacter[]> {
  const { reader, fields } = await characterReader(event, client, calendar)

  const characters = await allRows<StoredCalendarCharacter>((from, to) =>
    reader
      .from("characters")
      .select(fields, { count: "exact" })
      .eq("calendar_id", calendar.id!)
      .order("id")
      .range(from, to)
      .overrideTypes<StoredCalendarCharacter[], { merge: false }>()
  )
  return characters.map(toSentCharacter).filter(({ birth, death }) => birth || death)
}

const MENTIONS_PER_REQUEST = 100

export async function withMentionedCharacters<
  T extends Pick<Calendar, "world" | "events" | "characters">
>(event: H3Event, client: SupabaseClient, calendar: T): Promise<T> {
  const { isGm, reader, fields } = await characterReader(event, client, calendar)

  const known = new Set(calendar.characters?.map(({ shortId }) => shortId))
  const mentioned = new Set(calendar.events.flatMap(({ description }) => mentionedIds(description)))
  const missing = [...mentioned].filter((shortId) => !known.has(shortId))

  const requests = []
  for (let start = 0; start < missing.length; start += MENTIONS_PER_REQUEST) {
    requests.push(
      reader
        .from("characters")
        .select(fields)
        .eq("world_id", calendar.world!.id!)
        .in("short_id", missing.slice(start, start + MENTIONS_PER_REQUEST))
        .overrideTypes<StoredCalendarCharacter[], { merge: false }>()
    )
  }
  const pages = await Promise.all(requests)
  if (pages.some(({ error }) => error)) throw unknownError()

  const mentionedCharacters = pages.flatMap(({ data }) => data ?? []).map(toSentCharacter)
  if (isGm) return { ...calendar, mentionedCharacters }

  for (const { shortId } of mentionedCharacters) known.add(shortId)
  return {
    ...calendar,
    mentionedCharacters,
    events: calendar.events.map((shown) =>
      shown.description
        ? { ...shown, description: withoutMentions(shown.description, (id) => known.has(id)) }
        : shown
    )
  }
}
