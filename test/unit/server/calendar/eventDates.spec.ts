import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { calendarFrame } from "#shared/utils/calendar"
import { validationError } from "@@/server/utils/request/apiErrors"
import { assertValidCalendarEventDates } from "@@/server/utils/calendar/eventDates"

describe("assertValidCalendarEventDates", () => {
  beforeAll(() => {
    vi.stubGlobal("createError", (error: object) => error)
    vi.stubGlobal("validationError", validationError)
  })
  afterAll(() => vi.unstubAllGlobals())

  const frame = calendarFrame([{ name: "Primo", days: 30, position: 0 }])
  const events = (length: number, wrong: number[] = []) =>
    Array.from({ length }, (_, index) => ({
      startDate: { day: wrong.includes(index) ? 31 : 1, month: 0, year: 1 },
      orphaned: false
    }))

  it("lists every wrong date with its event, in order", async () => {
    await expect(
      assertValidCalendarEventDates(frame, events(60, [0, 20, 59]))
    ).rejects.toMatchObject({
      statusCode: 401,
      data: {
        errors: [0, 20, 59].map((index) => ({
          path: ["events", index, "startDate"],
          code: "day_out_of_month"
        }))
      }
    })
  })

  it("leaves orphaned events out", async () => {
    const orphans = events(3, [1]).map((event) => ({ ...event, orphaned: true }))

    await expect(assertValidCalendarEventDates(frame, orphans)).resolves.toBeUndefined()
  })

  it("lets other work go on while it checks many events", async () => {
    let turns = 0
    let isChecking = true
    const otherWork = () => {
      turns++
      if (isChecking) setImmediate(otherWork)
    }
    setImmediate(otherWork)

    await assertValidCalendarEventDates(frame, events(200))
    isChecking = false

    expect(turns).toBeGreaterThan(5)
  })
})
