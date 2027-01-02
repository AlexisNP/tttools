import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import { CALENDAR_EVENTS_LIMIT, type CalendarEvent } from "@@/models/CalendarEvent"
import { eventCategories } from "@@/models/Category"
import { call } from "../helpers/api"
import {
  admin,
  createCalendar,
  createCategory,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const BATCH = 1000

describe("a calendar with as many events as it can have, each in three categories", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let calendar: { id: number; short_id: string }
  let births: number
  let feasts: number
  let wars: number
  let plots: number
  const ids: number[] = []

  const read = async (user: TestUser | null): Promise<CalendarEvent[]> => {
    const res = await call(
      user,
      "GET",
      `/api/calendars/query?shortId=${calendar.short_id}&full=true`
    )
    expect(res.status).toBe(200)
    return res.body.data.events
  }
  const namesOf = (events: CalendarEvent[]) =>
    new Set(
      events.map((event) =>
        eventCategories(event)
          .map(({ name, secret }) => (secret ? `${name} (secret)` : name))
          .join(", ")
      )
    )

  beforeAll(async () => {
    gm = await createUser("Full GM")
    calendar = await createCalendar((await createWorld(gm)).id)
    ;[births, feasts, wars, plots] = (
      await Promise.all([
        createCategory(calendar.id, "Births"),
        createCategory(calendar.id, "Feasts"),
        createCategory(calendar.id, "Wars"),
        createCategory(calendar.id, "Plots", "violet", true)
      ])
    ).map(({ id }) => id) as [number, number, number, number]

    for (let from = 0; from < CALENDAR_EVENTS_LIMIT; from += BATCH) {
      const { data } = await admin
        .from("calendar_events")
        .insert(
          Array.from({ length: BATCH }, (_, index) => ({
            title: `Event ${from + index}`,
            start_date: { day: 1 + (index % 28), month: index % 3, year: from + index },
            category: feasts,
            calendar_id: calendar.id
          }))
        )
        .select("id")
        .throwOnError()
      const added = data.map(({ id }) => id as number)
      await admin
        .from("calendar_event_categories_links")
        .insert(
          added.flatMap((id) => [
            { calendar_event_id: id, calendar_event_category_id: wars, secret: false },
            { calendar_event_id: id, calendar_event_category_id: plots, secret: true }
          ])
        )
        .throwOnError()
      ids.push(...added)
    }
  })

  afterAll(() => deleteUser(gm))

  it("gives the GM every event once, with its categories", async () => {
    const events = await read(gm)
    expect(events.map(({ id }) => id)).toEqual(ids.toSorted((a, b) => a - b))
    expect(namesOf(events)).toEqual(new Set(["Feasts, Plots (secret), Wars"]))
  })

  it("gives visitors every event once, without the secret category", async () => {
    const events = await read(null)
    expect(events.map(({ id }) => id)).toEqual(ids.toSorted((a, b) => a - b))
    expect(namesOf(events)).toEqual(new Set(["Feasts, Wars"]))
  })

  it("adds and removes categories on all of them in one save", async () => {
    const res = await call(gm, "PATCH", `/api/calendars/${calendar.id}/events`, {
      ids,
      changes: { addCategoryIds: [births], removeCategoryIds: [feasts] }
    })
    expect(res).toMatchObject({ status: 200, body: { updated: CALENDAR_EVENTS_LIMIT } })
    expect(namesOf(await read(gm))).toEqual(new Set(["Wars, Births, Plots (secret)"]))
  })
})
