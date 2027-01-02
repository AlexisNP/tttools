import type { SupabaseClient } from "@supabase/supabase-js"
import type { DateShift } from "@@/models/Date"
import { movedEventDates } from "#shared/utils/calendar"

const MESSAGES = {
  unknown_event: "Un de ces évènements n'est plus dans ce calendrier.",
  cannot_move: "Un de ces évènements ne peut pas être déplacé à cette date."
}

export const UNKNOWN_EVENT = issuesByCode("ids", { unknown_event: MESSAGES.unknown_event })
const CANNOT_MOVE = issuesByCode(["changes", "shift"], { cannot_move: MESSAGES.cannot_move })

export async function movedDates(
  client: SupabaseClient,
  calendarId: number,
  ids: number[],
  shift: DateShift
) {
  const wanted = new Set(ids)
  const events = (await storedEventDates(client, calendarId)).filter(({ id }) => wanted.has(id))
  const calendar = await calendarDateRules(client, calendarId)
  if (!calendar || events.length < wanted.size) {
    throw knownIssueError(UNKNOWN_EVENT.unknown_event, MESSAGES.unknown_event)
  }

  const { frame, weekLength } = calendar
  const canMove = shift.unit !== "weeks" || weekLength > 0
  const dates = []
  for (const [index, event] of events.entries()) {
    await letOthersRun(index)
    const moved = canMove && movedEventDates(event, shift, frame, weekLength)
    if (!moved || "issue" in moved) {
      throw knownIssueError(CANNOT_MOVE.cannot_move, MESSAGES.cannot_move)
    }
    dates.push({ id: event.id, ...moved.dates })
  }
  return dates
}
