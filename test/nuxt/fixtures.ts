import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { Category } from "@@/models/Category"
import type { CalendarCharacter } from "@@/models/Characters"

export const GM_ID = "11111111-1111-1111-1111-111111111111"
export const OTHER_USER_ID = "22222222-2222-2222-2222-222222222222"

/** JWT claims as returned by useSupabaseUser() */
export const claims = (sub: string) => ({
  sub,
  email: `${sub.slice(0, 4)}@example.com`,
  role: "authenticated",
  user_role: "user",
  user_metadata: { full_name: "Test User" }
})

export const categories = (): Category[] => [
  { id: 1, name: "mort", color: "red" },
  { id: 2, name: "fête", color: "lime" },
  { id: 3, name: "commerce", color: "amber" }
]

/** Unsorted on purpose: the store has to sort them chronologically */
export const events = (): CalendarEvent[] => [
  { id: 3, title: "Harvest", startDate: { day: 10, month: 1, year: 5 }, category: categories()[1] },
  { id: 5, title: "Far future", startDate: { day: 3, month: 2, year: 7 } },
  { id: 1, title: "Founding", startDate: { day: 1, month: 0, year: 5 } },
  {
    id: 2,
    title: "Long war",
    startDate: { day: 20, month: 0, year: 5 },
    endDate: { day: 5, month: 1, year: 5 },
    category: categories()[0]
  },
  { id: 4, title: "Ancient times", startDate: { day: 1, month: 0, year: -3 }, hidden: true }
]

/**
 * A 3-month year (30 + 28 + 31 days), "today" is 10 Secundo 5.
 * Positions are 0-based, like calendars created through the app.
 */
export const calendar = (overrides: Partial<Calendar> = {}): Calendar => ({
  id: 42,
  name: "Test calendar",
  state: "published",
  today: { day: 10, month: 1, year: 5 },
  months: [
    { id: 3, name: "Tertio", days: 31, position: 2 },
    { id: 1, name: "Primo", days: 30, position: 0 },
    { id: 2, name: "Secundo", days: 28, position: 1 }
  ],
  events: events(),
  categories: categories(),
  world: { id: 7, name: "Test world", gmId: GM_ID, state: "published" },
  ...overrides
})

export const character = (
  id: number,
  name: string,
  extra: Partial<CalendarCharacter> = {}
): CalendarCharacter => ({ id, shortId: `character-${id}`, name, hidden: false, ...extra })
