import { describe, expect, it } from "vitest"
import { postCalendarSchema } from "@@/models/CalendarConfig"
import { isCalendarEvent, postEventBodySchema } from "@@/models/CalendarEvent"
import { calendarMonthSchema } from "@@/models/CalendarMonth"
import { categorySchema } from "@@/models/Category"
import { isCharacter } from "@@/models/Characters"
import { rpgColorSchema } from "@@/models/Color"
import { dateSchema } from "@@/models/Date"
import { postWorldSchema } from "@@/models/World"

const issuePaths = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((issue) => issue.path.join(".")) ?? []

describe("dateSchema", () => {
  it("accepts a whole date, including negative years and month 0", () => {
    expect(dateSchema.parse({ day: 1, month: 0, year: -350 })).toEqual({
      day: 1,
      month: 0,
      year: -350
    })
  })

  it("rejects day 0, decimals and missing parts", () => {
    expect(dateSchema.safeParse({ day: 0, month: 0, year: 1 }).success).toBe(false)
    expect(dateSchema.safeParse({ day: 1.5, month: 0, year: 1 }).success).toBe(false)
    expect(dateSchema.safeParse({ day: 1, month: 0 }).success).toBe(false)
  })
})

describe("rpgColorSchema", () => {
  it("accepts the palette colors only", () => {
    expect(rpgColorSchema.safeParse("emerald").success).toBe(true)
    expect(rpgColorSchema.safeParse("chartreuse").success).toBe(false)
  })
})

describe("postWorldSchema", () => {
  it("fills in the default color and state", () => {
    expect(postWorldSchema.parse({ name: "Léïm" })).toEqual({
      name: "Léïm",
      color: "white",
      state: "draft"
    })
  })

  it("rejects an unknown color and a missing name", () => {
    expect(issuePaths(postWorldSchema.safeParse({ name: "Léïm", color: "chartreuse" }))).toEqual([
      "color"
    ])
    expect(issuePaths(postWorldSchema.safeParse({}))).toEqual(["name"])
  })
})

describe("calendarMonthSchema", () => {
  it("accepts a month of at least 12 days", () => {
    expect(calendarMonthSchema.safeParse({ name: "Jalen", days: 12 }).success).toBe(true)
  })

  it("rejects short months and long names", () => {
    expect(calendarMonthSchema.safeParse({ name: "Jalen", days: 11 }).success).toBe(false)
    expect(calendarMonthSchema.safeParse({ name: "x".repeat(65), days: 30 }).success).toBe(false)
  })
})

describe("postCalendarSchema", () => {
  const calendar = {
    name: "Calendrier solaire",
    worldId: 1,
    today: { day: 1, month: 0, year: 1 },
    months: [{ name: "Jalen", days: 32 }]
  }

  it("accepts a calendar and defaults its state to draft", () => {
    expect(postCalendarSchema.parse(calendar).state).toBe("draft")
  })

  it("needs at least one month", () => {
    expect(issuePaths(postCalendarSchema.safeParse({ ...calendar, months: [] }))).toEqual([
      "months"
    ])
  })

  it("validates each month", () => {
    const result = postCalendarSchema.safeParse({
      ...calendar,
      months: [{ name: "Jalen", days: 3 }]
    })

    expect(issuePaths(result)).toEqual(["months.0.days"])
  })
})

describe("postEventBodySchema", () => {
  const body = {
    event: { title: "La Rupture", startDate: { day: 26, month: 5, year: -756 } },
    calendarId: 1
  }

  it("accepts a minimal event", () => {
    expect(postEventBodySchema.safeParse(body).success).toBe(true)
  })

  it("enforces the length limits of title, description and location", () => {
    const tooLong = {
      ...body,
      event: {
        ...body.event,
        title: "x".repeat(121),
        description: "x".repeat(1201),
        location: "x".repeat(161)
      }
    }

    expect(issuePaths(postEventBodySchema.safeParse(tooLong))).toEqual([
      "event.title",
      "event.description",
      "event.location"
    ])
  })

  it("defaults the category color", () => {
    const withCategory = { ...body, event: { ...body.event, category: { id: 3, name: "Mort" } } }

    expect(postEventBodySchema.parse(withCategory).event.category?.color).toBe("black")
  })

  it("accepts the calendar id as a numeric string", () => {
    expect(postEventBodySchema.parse({ ...body, calendarId: "12" }).calendarId).toBe(12)
  })

  it("rejects a calendar id that is not a positive integer", () => {
    expect(postEventBodySchema.safeParse({ ...body, calendarId: "abc" }).success).toBe(false)
    expect(postEventBodySchema.safeParse({ ...body, calendarId: 0 }).success).toBe(false)
  })
})

describe("categorySchema", () => {
  it("accepts the calendar id as a numeric string and defaults the color", () => {
    expect(categorySchema.parse({ category: { name: "Mort" }, calendarId: "4" })).toEqual({
      category: { name: "Mort", color: "black" },
      calendarId: 4
    })
  })
})

describe("type guards", () => {
  it("tells events and characters apart", () => {
    const event = { title: "La Rupture", startDate: { day: 1, month: 0, year: 1 } }
    const character = { name: "Asménys", birth: { day: 1, month: 0, year: 1 } }

    expect(isCalendarEvent(event)).toBe(true)
    expect(isCalendarEvent(character)).toBe(false)
    expect(isCharacter(character)).toBe(true)
    expect(isCharacter(event)).toBe(false)
  })
})
