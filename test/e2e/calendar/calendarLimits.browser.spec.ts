import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

describe("calendars at the limits", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number

  beforeAll(async () => {
    gm = await createUser("Limits GM")
    worldId = (await createWorld(gm)).id
  })
  afterAll(() => deleteUser(gm))

  async function expectAnswer(path: string) {
    const answer = await fetch(url(path), { signal: AbortSignal.timeout(15_000) })
    expect(answer.status).toBe(200)
    return answer.text()
  }

  async function expectPages(shortId: string, name: string) {
    for (const query of ["", "?day=1&month=1&year=999999"]) {
      expect(await expectAnswer(`/calendars/${shortId}${query}`)).toContain(name)
      await expectAnswer("/api/health")
    }
  }

  it("answers for a yearly event on a day that almost never exists", async () => {
    const cycles = [9973, 9967, 9949, 9941, 9931, 9929, 9923, 9907, 9901, 9887, 9883, 9871]
    const calendar = await createCalendar(worldId, "published", {
      leap_rules: cycles.map((every) => ({ month: 1, days: 1, every, offset: 0 }))
    })
    await createEvent(
      calendar.id,
      "Rare",
      { day: 40, month: 1, year: 0 },
      { repeat: { unit: "year", every: 1 } }
    )

    await expectPages(calendar.short_id, calendar.name)
  })

  it("answers for a long month full of daily events", async () => {
    const calendar = await createCalendar(worldId)
    const { error: monthError } = await admin
      .from("calendar_months")
      .update({ days: 400 })
      .eq("calendar_id", calendar.id)
    if (monthError) throw monthError
    const { error } = await admin.from("calendar_events").insert(
      Array.from({ length: 1_000 }, (_, index) => ({
        title: `Daily ${index}`,
        start_date: { day: 1, month: 0, year: 0 },
        repeat: { unit: "day", every: 1 },
        calendar_id: calendar.id
      }))
    )
    if (error) throw error

    await expectPages(calendar.short_id, calendar.name)
  })
})
