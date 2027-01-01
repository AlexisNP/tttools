import { describe, expect, it } from "vitest"
import { areValidWeekdays, CALENDAR_NAME_MAX, postCalendarSchema } from "@@/models/CalendarConfig"
import {
  CALENDAR_EVENTS_MAX,
  EVENT_WIKI_MAX,
  REMOVED_MONTH_NAME_MAX,
  calendarEventInputIssues,
  isCalendarEvent,
  isWebLink,
  postEventBodySchema,
  CALENDAR_EVENTS_LIMIT,
  EVENT_CATEGORIES_MAX,
  EVENT_LOCATION_MAX,
  deleteEventsSchema,
  patchEventsSchema
} from "@@/models/CalendarEvent"
import {
  MONTH_MAX_DAYS,
  MONTH_NAME_MAX,
  MONTHS_MAX,
  calendarMonthSchema,
  isValidMonthLength
} from "@@/models/CalendarMonth"
import { isCharacter } from "@@/models/Characters"
import { rpgColorSchema } from "@@/models/Color"
import { DATE_SHIFT_MAX, DAY_MAX, YEAR_MAX, dateSchema, dateShiftSchema } from "@@/models/Date"
import {
  mainCalendarSchema,
  postWorldSchema,
  WORLD_DESCRIPTION_MAX,
  WORLD_NAME_MAX,
  WORLD_SCENES
} from "@@/models/World"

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

  it.each([
    ["day", 1, DAY_MAX],
    ["month", -1, MONTHS_MAX - 1],
    ["year", -YEAR_MAX, YEAR_MAX]
  ] as const)("keeps the %s from %i to %i", (part, least, most) => {
    const paths = (value: number) =>
      issuePaths(dateSchema.safeParse({ day: 1, month: 0, year: 1, [part]: value }))

    expect(paths(least)).toEqual([])
    expect(paths(most)).toEqual([])
    expect(paths(least - 1)).toEqual([part])
    expect(paths(most + 1)).toEqual([part])
  })
})

describe("dateShiftSchema", () => {
  it("accepts a whole amount, either way, up to the limit", () => {
    expect(dateShiftSchema.parse({ amount: -3, unit: "weeks" })).toEqual({
      amount: -3,
      unit: "weeks"
    })
    expect(dateShiftSchema.safeParse({ amount: DATE_SHIFT_MAX, unit: "years" }).success).toBe(true)
    expect(dateShiftSchema.safeParse({ amount: -DATE_SHIFT_MAX, unit: "days" }).success).toBe(true)
  })

  it("refuses fractions, amounts past the limit and unknown units", () => {
    expect(issuePaths(dateShiftSchema.safeParse({ amount: 1.5, unit: "days" }))).toEqual(["amount"])
    expect(
      issuePaths(dateShiftSchema.safeParse({ amount: DATE_SHIFT_MAX + 1, unit: "days" }))
    ).toEqual(["amount"])
    expect(issuePaths(dateShiftSchema.safeParse({ amount: 1, unit: "hours" }))).toEqual(["unit"])
  })
})

describe("rpgColorSchema", () => {
  it("accepts the palette colors only", () => {
    expect(rpgColorSchema.safeParse("emerald").success).toBe(true)
    expect(rpgColorSchema.safeParse("chartreuse").success).toBe(false)
  })
})

describe("isWebLink", () => {
  it.each(["https://example.com", "HTTP://example.com"])("takes %s", (link) => {
    expect(isWebLink(link)).toBe(true)
  })

  it.each(["ftp://example.com", "javascript:alert(1)", "/wiki/moissons", "", null, undefined])(
    "refuses %s",
    (link) => {
      expect(isWebLink(link)).toBe(false)
    }
  )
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

  // Only the banner routes set the banner, once its file is stored
  it("drops a banner path", () => {
    expect(postWorldSchema.parse({ name: "Léïm", bannerPath: "1/x.webp" })).not.toHaveProperty(
      "bannerPath"
    )
  })

  it("keeps a known landscape, and refuses the others", () => {
    for (const scene of WORLD_SCENES) {
      expect(postWorldSchema.parse({ name: "Léïm", scene }).scene).toBe(scene)
    }
    expect(issuePaths(postWorldSchema.safeParse({ name: "Léïm", scene: "volcano" }))).toEqual([
      "scene"
    ])
  })

  it("leaves a missing landscape out, so that the stored one is kept", () => {
    expect(postWorldSchema.parse({ name: "Léïm" })).not.toHaveProperty("scene")
  })

  it("limits the lengths of the name and the description", () => {
    const paths = (name: number, description: number) =>
      issuePaths(
        postWorldSchema.safeParse({ name: "x".repeat(name), description: "x".repeat(description) })
      )

    expect(paths(WORLD_NAME_MAX, WORLD_DESCRIPTION_MAX)).toEqual([])
    expect(paths(WORLD_NAME_MAX + 1, WORLD_DESCRIPTION_MAX)).toEqual(["name"])
    expect(paths(WORLD_NAME_MAX, WORLD_DESCRIPTION_MAX + 1)).toEqual(["description"])
  })
})

describe("calendarMonthSchema", () => {
  it("accepts a month of at least 12 days", () => {
    expect(calendarMonthSchema.safeParse({ name: "Jalen", days: 12 }).success).toBe(true)
  })

  it("rejects short months and long names", () => {
    const named = (length: number) =>
      calendarMonthSchema.safeParse({ name: "x".repeat(length), days: 30 }).success

    expect(calendarMonthSchema.safeParse({ name: "Jalen", days: 11 }).success).toBe(false)
    expect(named(MONTH_NAME_MAX)).toBe(true)
    expect(named(MONTH_NAME_MAX + 1)).toBe(false)
  })

  it("limits the length of a month, as the forms do", () => {
    const paths = (days: number) =>
      issuePaths(calendarMonthSchema.safeParse({ name: "Jalen", days }))

    expect(paths(MONTH_MAX_DAYS)).toEqual([])
    expect(paths(MONTH_MAX_DAYS + 1)).toEqual(["days"])
    expect(isValidMonthLength({ days: MONTH_MAX_DAYS })).toBe(true)
    expect(isValidMonthLength({ days: MONTH_MAX_DAYS + 1 })).toBe(false)
  })

  it("accepts blocks of 0 to 11 extra days, in the week or not", () => {
    expect(
      calendarMonthSchema.safeParse({ name: "Mi-hiver", days: 0, kind: "extra" }).success
    ).toBe(true)
    expect(
      calendarMonthSchema.safeParse({ name: "Mi-hiver", days: 11, kind: "extra", inWeek: false })
        .success
    ).toBe(true)
  })

  it("rejects longer extra days, unknown kinds, and regular months outside the week", () => {
    const paths = (month: unknown) => issuePaths(calendarMonthSchema.safeParse(month))

    expect(paths({ name: "Mi-hiver", days: 12, kind: "extra" })).toEqual(["days"])
    expect(paths({ name: "Mi-hiver", days: -1, kind: "extra" })).toEqual(["days"])
    expect(paths({ name: "Jalen", days: 30, kind: "festival" })).toEqual(["kind"])
    expect(paths({ name: "Jalen", days: 30, inWeek: false })).toEqual(["inWeek"])
    expect(paths({ name: "Jalen", days: 30, kind: "month", inWeek: true })).toEqual([])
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

  it("takes whether to list the calendar on Explore, and tells when it is not sent", () => {
    const parse = (listOnExplore?: unknown) =>
      postCalendarSchema.safeParse({ ...calendar, listOnExplore })

    expect(parse(true).data?.listOnExplore).toBe(true)
    expect(parse(false).data?.listOnExplore).toBe(false)
    expect(parse().data?.listOnExplore).toBeUndefined()
    expect(issuePaths(parse("yes"))).toEqual(["listOnExplore"])
  })

  it("drops whether the calendar is its world's main one", () => {
    expect(postCalendarSchema.parse({ ...calendar, isMain: true })).not.toHaveProperty("isMain")
  })

  it("limits the length of the name and the number of months", () => {
    const paths = (changes: object) =>
      issuePaths(postCalendarSchema.safeParse({ ...calendar, ...changes }))
    const months = (length: number) => ({
      months: Array.from({ length }, () => ({ name: "Jalen", days: 30 }))
    })

    expect(paths({ name: "x".repeat(CALENDAR_NAME_MAX) })).toEqual([])
    expect(paths({ name: "x".repeat(CALENDAR_NAME_MAX + 1) })).toEqual(["name"])
    expect(paths(months(MONTHS_MAX))).toEqual([])
    expect(paths(months(MONTHS_MAX + 1))).toEqual(["months"])
  })

  it("limits the years of the eras", () => {
    const paths = (start: number, end: number) =>
      issuePaths(
        postCalendarSchema.safeParse({
          ...calendar,
          eras: [
            {
              name: "Ère",
              acronym: "E",
              start: { day: 1, month: 0, year: start },
              end: { day: 1, month: 0, year: end }
            }
          ]
        })
      )

    expect(paths(-YEAR_MAX, YEAR_MAX)).toEqual([])
    expect(paths(-YEAR_MAX - 1, YEAR_MAX)).toEqual(["eras.0.start.year"])
    expect(paths(-YEAR_MAX, YEAR_MAX + 1)).toEqual(["eras.0.end.year"])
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

  describe("weeks", () => {
    const withWeeks = (weekdays: unknown, weekStart: unknown) => ({
      ...calendar,
      weekdays,
      weekStart
    })
    const paths = (weekdays: unknown, weekStart: unknown) =>
      issuePaths(postCalendarSchema.safeParse(withWeeks(weekdays, weekStart)))

    it("leaves the weeks out when they are not sent", () => {
      const parsed = postCalendarSchema.parse(calendar)

      expect(parsed.weekdays).toBeUndefined()
      expect(parsed.weekStart).toBeUndefined()
    })

    it("accepts no weeks, or a week of 2 to 14 days starting on one of them", () => {
      expect(paths([], 0)).toEqual([])
      expect(paths(["Lun", "Mar"], 1)).toEqual([])
      expect(
        paths(
          Array.from({ length: 14 }, (_, i) => `Jour ${i}`),
          13
        )
      ).toEqual([])
    })

    it("trims weekday names", () => {
      expect(postCalendarSchema.parse(withWeeks([" Lun ", "Mar"], 0)).weekdays).toEqual([
        "Lun",
        "Mar"
      ])
    })

    it("rejects a 1-day week, more than 14 days, and empty or long names", () => {
      expect(paths(["Lun"], 0)).toEqual(["weekdays"])
      expect(
        paths(
          Array.from({ length: 15 }, (_, i) => `Jour ${i}`),
          0
        )
      ).toEqual(["weekdays"])
      expect(paths(["Lun", "  "], 0)).toEqual(["weekdays.1"])
      expect(paths(["Lun", "x".repeat(65)], 0)).toEqual(["weekdays.1"])
    })

    it("rejects a start weekday outside the week", () => {
      expect(paths(["Lun", "Mar"], 2)).toEqual(["weekStart"])
      expect(paths(["Lun", "Mar"], -1)).toEqual(["weekStart"])
      expect(paths(["Lun", "Mar"], 0.5)).toEqual(["weekStart"])
      expect(paths([], 1)).toEqual(["weekStart"])
    })

    it("needs the weekdays and the start weekday together", () => {
      expect(issuePaths(postCalendarSchema.safeParse({ ...calendar, weekdays: [] }))).toEqual([
        "weekStart"
      ])
      expect(issuePaths(postCalendarSchema.safeParse({ ...calendar, weekStart: 0 }))).toEqual([
        "weekStart"
      ])
    })
  })
})

describe("postCalendarSchema extra days and leap rules", () => {
  const calendar = {
    name: "Calendrier solaire",
    worldId: 1,
    months: [
      { name: "Jalen", days: 30, position: 0 },
      { name: "Fév", days: 28, position: 1 },
      { name: "Mi-hiver", days: 0, kind: "extra", position: 2 }
    ]
  }
  const gregorian = [
    { month: 1, days: 1, every: 4, offset: 0 },
    { month: 1, days: -1, every: 100, offset: 0 },
    { month: 1, days: 1, every: 400, offset: 0 }
  ]
  const paths = (body: unknown) => issuePaths(postCalendarSchema.safeParse(body))

  it("leaves the leap rules out when they are not sent", () => {
    expect(postCalendarSchema.parse(calendar).leapRules).toBeUndefined()
  })

  it("accepts no rules, Gregorian rules, and a leap festival day", () => {
    expect(paths({ ...calendar, leapRules: [] })).toEqual([])
    expect(paths({ ...calendar, leapRules: gregorian })).toEqual([])
    expect(paths({ ...calendar, leapRules: [{ month: 2, days: 1, every: 4, offset: 2 }] })).toEqual(
      []
    )
  })

  it("needs a regular month", () => {
    expect(paths({ ...calendar, months: [{ name: "Mi-hiver", days: 5, kind: "extra" }] })).toEqual([
      "months"
    ])
  })

  it("rejects malformed rules", () => {
    const rule = { month: 1, days: 1, every: 4, offset: 0 }

    expect(paths({ ...calendar, leapRules: [{ ...rule, days: 0 }] })).toEqual(["leapRules.0.days"])
    expect(paths({ ...calendar, leapRules: [{ ...rule, days: 32 }] })).toEqual(["leapRules.0.days"])
    expect(paths({ ...calendar, leapRules: [{ ...rule, every: 0 }] })).toEqual([
      "leapRules.0.every"
    ])
    expect(paths({ ...calendar, leapRules: [{ ...rule, offset: 4 }] })).toEqual([
      "leapRules.0.offset"
    ])
    expect(paths({ ...calendar, leapRules: Array.from({ length: 13 }, () => rule) })).toEqual([
      "leapRules"
    ])
  })

  it("rejects a rule on a missing month", () => {
    expect(paths({ ...calendar, leapRules: [{ month: 3, days: 1, every: 4, offset: 0 }] })).toEqual(
      ["leapRules.0.month"]
    )
  })

  it("rejects rules leaving a month without days, or extra days below 0", () => {
    expect(
      paths({ ...calendar, leapRules: [{ month: 1, days: -28, every: 4, offset: 0 }] })
    ).toEqual(["leapRules"])
    expect(
      paths({ ...calendar, leapRules: [{ month: 2, days: -1, every: 4, offset: 0 }] })
    ).toEqual(["leapRules"])
  })

  it("reads months in calendar order, by position", () => {
    const months = [
      { name: "Mi-hiver", days: 0, kind: "extra", position: 1 },
      { name: "Jalen", days: 30, position: 0 }
    ]

    expect(
      paths({ ...calendar, months, leapRules: [{ month: 1, days: 1, every: 4, offset: 0 }] })
    ).toEqual([])
    expect(
      paths({ ...calendar, months, leapRules: [{ month: 1, days: -1, every: 4, offset: 0 }] })
    ).toEqual(["leapRules"])
  })
})

describe("postCalendarSchema seasons", () => {
  const calendar = {
    name: "Calendrier solaire",
    worldId: 1,
    months: [
      { name: "Jalen", days: 30, position: 0 },
      { name: "Fév", days: 28, position: 1 },
      { name: "Mi-hiver", days: 0, kind: "extra", position: 2 }
    ]
  }
  const paths = (body: unknown) => issuePaths(postCalendarSchema.safeParse(body))

  it("leaves the seasons out when they are not sent", () => {
    expect(postCalendarSchema.parse(calendar).seasons).toBeUndefined()
  })

  it("accepts no seasons, and seasons starting with any month, extra days included", () => {
    expect(paths({ ...calendar, seasons: [] })).toEqual([])
    expect(
      paths({
        ...calendar,
        seasons: [
          { name: "Été", month: 0 },
          { name: "Fêtes", month: 2 }
        ]
      })
    ).toEqual([])
  })

  it("accepts the app's colours, on some seasons only", () => {
    const parsed = postCalendarSchema.parse({
      ...calendar,
      seasons: [
        { name: "Été", month: 0, color: "amber" },
        { name: "Hiver", month: 1 }
      ]
    })

    expect(parsed.seasons).toEqual([
      { name: "Été", month: 0, color: "amber" },
      { name: "Hiver", month: 1 }
    ])
  })

  it("rejects colours the app does not have", () => {
    expect(paths({ ...calendar, seasons: [{ name: "Été", month: 0, color: "azure" }] })).toEqual([
      "seasons.0.color"
    ])
    expect(paths({ ...calendar, seasons: [{ name: "Été", month: 0, color: null }] })).toEqual([
      "seasons.0.color"
    ])
  })

  it("trims season names", () => {
    expect(
      postCalendarSchema.parse({ ...calendar, seasons: [{ name: " Été ", month: 0 }] }).seasons
    ).toEqual([{ name: "Été", month: 0 }])
  })

  it("rejects malformed seasons", () => {
    expect(paths({ ...calendar, seasons: [{ name: " ", month: 0 }] })).toEqual(["seasons.0.name"])
    expect(paths({ ...calendar, seasons: [{ name: "Été", month: -1 }] })).toEqual([
      "seasons.0.month"
    ])
    expect(paths({ ...calendar, seasons: [{ name: "x".repeat(65), month: 0 }] })).toEqual([
      "seasons.0.name"
    ])
    expect(
      paths({ ...calendar, seasons: Array.from({ length: 13 }, () => ({ name: "Été", month: 0 })) })
    ).toEqual(["seasons"])
  })

  it("rejects a missing month and two seasons starting on the same day", () => {
    expect(paths({ ...calendar, seasons: [{ name: "Été", month: 3 }] })).toEqual([
      "seasons.0.month"
    ])
    expect(
      paths({
        ...calendar,
        seasons: [
          { name: "Été", month: 1 },
          { name: "Hiver", month: 1, day: 1 }
        ]
      })
    ).toEqual(["seasons.1.day"])
  })

  it("accepts several seasons in a month, on different days", () => {
    expect(
      paths({
        ...calendar,
        seasons: [
          { name: "Été", month: 0 },
          { name: "Automne", month: 0, day: 15 },
          { name: "Hiver", month: 0, day: 30 }
        ]
      })
    ).toEqual([])
  })

  it("rejects a start day below 1 or past the end of its month", () => {
    expect(paths({ ...calendar, seasons: [{ name: "Été", month: 0, day: 0 }] })).toEqual([
      "seasons.0.day"
    ])
    expect(paths({ ...calendar, seasons: [{ name: "Été", month: 0, day: 1.5 }] })).toEqual([
      "seasons.0.day"
    ])
    expect(
      paths({ ...calendar, seasons: [{ name: "Été", month: 1, day: 29 }], leapRules: [] })
    ).toEqual(["seasons.0.day"])
  })

  it("accepts a start day only leap years have, and day 1 of an empty block of extra days", () => {
    const leapRules = [{ month: 1, days: 1, every: 4, offset: 0 }]

    expect(
      paths({ ...calendar, seasons: [{ name: "Été", month: 1, day: 29 }], leapRules })
    ).toEqual([])
    expect(
      paths({ ...calendar, seasons: [{ name: "Été", month: 1, day: 30 }], leapRules })
    ).toEqual(["seasons.0.day"])
    expect(
      paths({ ...calendar, seasons: [{ name: "Fêtes", month: 2, day: 1 }], leapRules })
    ).toEqual([])
  })

  it("leaves start days to the API when the leap rules are not sent (an update keeps them)", () => {
    expect(paths({ ...calendar, seasons: [{ name: "Été", month: 1, day: 29 }] })).toEqual([])
  })
})

describe("postCalendarSchema eras", () => {
  const calendar = {
    name: "Calendrier solaire",
    worldId: 1,
    months: [
      { name: "Jalen", days: 30, position: 0 },
      { name: "Fév", days: 28, position: 1 }
    ]
  }
  const leapRules = [{ month: 1, days: 1, every: 4, offset: 0 }]
  const kings = {
    name: "Âge des Rois",
    acronym: "AR",
    start: { day: 1, month: 0, year: 3000 },
    end: { day: 12, month: 0, year: 3209 },
    resetYears: true,
    endsYear: true
  }
  const ruin = { name: "Ère de la Ruine", acronym: "ER", start: { day: 1, month: 0, year: 3210 } }
  const paths = (body: unknown) => issuePaths(postCalendarSchema.safeParse(body))

  it("leaves the eras out when they are not sent", () => {
    expect(postCalendarSchema.parse(calendar).eras).toBeUndefined()
  })

  it("accepts no eras, and eras following each other, the last without an end", () => {
    expect(paths({ ...calendar, eras: [] })).toEqual([])
    expect(paths({ ...calendar, leapRules, eras: [ruin, kings] })).toEqual([])
  })

  it("trims names and acronyms, and neither resets nor ends years by default", () => {
    const parsed = postCalendarSchema.parse({
      ...calendar,
      eras: [{ ...ruin, name: " Ruine ", acronym: " ER " }]
    })
    expect(parsed.eras).toEqual([
      { name: "Ruine", acronym: "ER", start: ruin.start, resetYears: false, endsYear: false }
    ])
  })

  it("rejects malformed eras", () => {
    expect(paths({ ...calendar, eras: [{ ...ruin, name: " " }] })).toEqual(["eras.0.name"])
    expect(paths({ ...calendar, eras: [{ ...ruin, acronym: "" }] })).toEqual(["eras.0.acronym"])
    expect(paths({ ...calendar, eras: [{ ...ruin, acronym: "ABCDEFGHI" }] })).toEqual([
      "eras.0.acronym"
    ])
    expect(
      paths({ ...calendar, eras: [{ ...ruin, start: { day: 0, month: 0, year: 1 } }] })
    ).toEqual(["eras.0.start.day"])
    expect(
      paths({ ...calendar, eras: [{ ...ruin, start: { day: 1, month: -1, year: 1 } }] })
    ).toEqual(["eras.0.start.month"])
    expect(paths({ ...calendar, eras: [{ ...ruin, resetYears: "yes" }] })).toEqual([
      "eras.0.resetYears"
    ])
    const many = Array.from({ length: 51 }, (_, year) => ({
      ...ruin,
      acronym: `E${year}`,
      start: { day: 1, month: 0, year },
      end: { day: 1, month: 0, year }
    }))
    expect(paths({ ...calendar, eras: many })).toEqual(["eras"])
  })

  it("checks eras against the calendar", () => {
    expect(
      paths({ ...calendar, eras: [{ ...ruin, start: { day: 1, month: 2, year: 1 } }] })
    ).toEqual(["eras.0.start"])
    expect(paths({ ...calendar, eras: [kings, { ...ruin, start: kings.end }] })).toEqual([
      "eras.1.start"
    ])
    expect(paths({ ...calendar, eras: [{ ...kings, end: undefined }, ruin] })).toEqual([
      "eras.0.endsYear",
      "eras.0.end"
    ])
    expect(paths({ ...calendar, eras: [kings, { ...ruin, acronym: "ar" }] })).toEqual([
      "eras.1.acronym"
    ])
  })

  it("checks days with the leap rules sent, and leaves them to the API otherwise", () => {
    const leapDay = { ...ruin, start: { day: 29, month: 1, year: 3212 } }
    expect(paths({ ...calendar, leapRules, eras: [leapDay] })).toEqual([])
    expect(
      paths({
        ...calendar,
        leapRules,
        eras: [{ ...leapDay, start: { ...leapDay.start, year: 3213 } }]
      })
    ).toEqual(["eras.0.start"])
    expect(
      paths({ ...calendar, eras: [{ ...leapDay, start: { ...leapDay.start, year: 3213 } }] })
    ).toEqual([])
  })

  it("refuses today on a day an era removes", () => {
    expect(paths({ ...calendar, today: { day: 13, month: 0, year: 3209 }, eras: [kings] })).toEqual(
      ["today"]
    )
    expect(paths({ ...calendar, today: { day: 12, month: 0, year: 3209 }, eras: [kings] })).toEqual(
      []
    )
  })
})

describe("postCalendarSchema categories", () => {
  const calendar = {
    name: "Calendrier solaire",
    worldId: 1,
    months: [{ name: "Jalen", days: 30 }]
  }
  const paths = (body: unknown) => issuePaths(postCalendarSchema.safeParse(body))

  it("leaves the categories out when they are not sent", () => {
    expect(postCalendarSchema.parse(calendar).categories).toBeUndefined()
  })

  it("accepts categories, new ones without an id", () => {
    expect(
      postCalendarSchema.parse({
        ...calendar,
        categories: [{ id: 2, name: "Décès", color: "red", hidden: true }, { name: " Naissance" }]
      }).categories
    ).toEqual([
      { id: 2, name: "Décès", color: "red", hidden: true },
      { name: "Naissance", color: "black", hidden: false }
    ])
  })

  it("refuses two categories with the same name or id", () => {
    expect(paths({ ...calendar, categories: [{ name: "Décès" }, { name: "décès " }] })).toEqual([
      "categories.1.name"
    ])
    expect(
      paths({
        ...calendar,
        categories: [
          { id: 1, name: "Décès" },
          { id: 1, name: "Naissance" }
        ]
      })
    ).toEqual(["categories.1.id"])
  })

  it("refuses more than 50 categories", () => {
    const categories = Array.from({ length: 51 }, (_, i) => ({ name: `Catégorie ${i}` }))

    expect(paths({ ...calendar, categories })).toEqual(["categories"])
    expect(paths({ ...calendar, categories: categories.slice(0, 50) })).toEqual([])
  })
})

describe("postCalendarSchema moons", () => {
  const calendar = {
    name: "Calendrier solaire",
    worldId: 1,
    months: [{ name: "Jalen", days: 30 }]
  }
  const paths = (body: unknown) => issuePaths(postCalendarSchema.safeParse(body))

  it("leaves the moons out when they are not sent", () => {
    expect(postCalendarSchema.parse(calendar).moons).toBeUndefined()
  })

  it("accepts moons, in the order sent", () => {
    expect(
      postCalendarSchema
        .parse({
          ...calendar,
          moons: [
            { name: "Semetos", cycle: 10, rounding: "floor", hidden: true },
            { name: " Ilia", cycle: 29.53, shift: 4 }
          ]
        })
        .moons?.map(({ name, cycle, shift, rounding, hidden }) => [
          name,
          cycle,
          shift,
          rounding,
          hidden
        ])
    ).toEqual([
      ["Semetos", 10, 0, "floor", true],
      ["Ilia", 29.53, 4, "round", false]
    ])
  })

  it("refuses two moons with the same name", () => {
    expect(
      paths({
        ...calendar,
        moons: [
          { name: "Ilia", cycle: 10 },
          { name: "ilia ", cycle: 12 }
        ]
      })
    ).toEqual(["moons.1.name"])
  })

  it("refuses more than 12 moons", () => {
    const moons = Array.from({ length: 13 }, (_, i) => ({ name: `Lune ${i}`, cycle: 10 + i }))

    expect(paths({ ...calendar, moons })).toEqual(["moons"])
    expect(paths({ ...calendar, moons: moons.slice(0, 12) })).toEqual([])
  })
})

describe("areValidWeekdays", () => {
  it("accepts no weeks, or 2 to 14 distinct non-blank names", () => {
    expect(areValidWeekdays([])).toBe(true)
    expect(areValidWeekdays(["Lun", "Mar"])).toBe(true)
    expect(areValidWeekdays(Array.from({ length: 14 }, (_, i) => `Jour ${i}`))).toBe(true)
  })

  it("rejects 1 or more than 14 days, blank names and the same name twice", () => {
    expect(areValidWeekdays(["Lun"])).toBe(false)
    expect(areValidWeekdays(Array.from({ length: 15 }, (_, i) => `Jour ${i}`))).toBe(false)
    expect(areValidWeekdays(["Lun", " "])).toBe(false)
    expect(areValidWeekdays(["Lun", "Lun "])).toBe(false)
  })
})

describe("postCalendarSchema events", () => {
  const calendar = {
    name: "Calendrier solaire",
    worldId: 1,
    months: [{ name: "Jalen", days: 30 }],
    categories: [
      { name: "Fêtes", color: "amber" },
      { name: "Notes", hidden: true }
    ]
  }
  const event = { title: "Fête des moissons", startDate: { day: 12, month: 0, year: 3 } }
  const paths = (body: unknown) => issuePaths(postCalendarSchema.safeParse(body))

  it("leaves the events out when they are not sent", () => {
    expect(postCalendarSchema.parse(calendar).events).toBeUndefined()
  })

  it("accepts events in the categories sent, or in none, public by default", () => {
    const events = postCalendarSchema.parse({
      ...calendar,
      events: [
        {
          ...event,
          title: " Fête des moissons ",
          description: "<p>Du pain pour tous.</p>",
          location: "Halsdorf",
          endDate: { day: 14, month: 0, year: 3 },
          repeat: { unit: "year", every: 1 },
          category: 0
        },
        { ...event, title: "Séance 1", hidden: true, category: 1 },
        { ...event, title: "Sans catégorie", category: null }
      ]
    }).events

    expect(events).toMatchObject([
      { title: "Fête des moissons", hidden: false, category: 0, repeat: { unit: "year" } },
      { title: "Séance 1", hidden: true, category: 1 },
      { title: "Sans catégorie", hidden: false, category: null }
    ])
  })

  it("refuses a category the calendar is not sent with", () => {
    expect(paths({ ...calendar, events: [event, { ...event, category: 2 }] })).toEqual([
      "events.1.category"
    ])
    expect(
      paths({ ...calendar, categories: undefined, events: [{ ...event, category: 0 }] })
    ).toEqual(["events.0.category"])
  })

  it("rejects malformed events", () => {
    expect(
      paths({
        ...calendar,
        events: [
          { ...event, title: "  " },
          {
            ...event,
            title: "x".repeat(121),
            description: "x".repeat(2401),
            location: "x".repeat(161)
          },
          { ...event, startDate: { day: 0, month: 0, year: 3 } },
          { ...event, repeat: { unit: "week", every: 1 } },
          { ...event, category: -1 }
        ]
      })
    ).toEqual([
      "events.0.title",
      "events.1.title",
      "events.1.description",
      "events.1.location",
      "events.2.startDate.day",
      "events.3.repeat.unit",
      "events.4.category"
    ])
  })

  it("keeps a wiki link and an orphaned event, as an imported calendar has them", () => {
    const events = postCalendarSchema.parse({
      ...calendar,
      events: [
        { ...event, wiki: " https://leim.example/wiki/moissons " },
        { ...event, orphaned: true }
      ]
    }).events

    expect(events).toMatchObject([
      { wiki: "https://leim.example/wiki/moissons", orphaned: false },
      { orphaned: true }
    ])
  })

  it("keeps the names of the deleted months an orphaned event's dates were in", () => {
    const events = postCalendarSchema.parse({
      ...calendar,
      events: [
        {
          ...event,
          startDate: { day: 12, month: -1, year: 3 },
          orphaned: true,
          removedMonths: { startDate: "Secundo" }
        }
      ]
    }).events

    expect(events).toMatchObject([{ orphaned: true, removedMonths: { startDate: "Secundo" } }])
  })

  it("refuses unknown fields and names too long among the deleted months", () => {
    expect(
      paths({
        ...calendar,
        events: [
          { ...event, removedMonths: { other: "Secundo" } },
          { ...event, removedMonths: { endDate: "x".repeat(REMOVED_MONTH_NAME_MAX + 1) } },
          { ...event, removedMonths: { repeatUntil: "" } }
        ]
      })
    ).toEqual([
      "events.0.removedMonths",
      "events.1.removedMonths.endDate",
      "events.2.removedMonths.repeatUntil"
    ])
  })

  it("refuses a wiki link that is not a web address", () => {
    expect(
      paths({
        ...calendar,
        events: [
          { ...event, wiki: "javascript:alert(1)" },
          { ...event, wiki: "ftp://leim.example/moissons" },
          { ...event, wiki: "moissons" },
          { ...event, wiki: `https://leim.example/${"x".repeat(EVENT_WIKI_MAX)}` }
        ]
      })
    ).toEqual(["events.0.wiki", "events.1.wiki", "events.2.wiki", "events.3.wiki"])
  })

  it("takes the other categories of an event, and refuses one it does not know", () => {
    const withOthers = (...otherCategories: object[]) => ({
      ...calendar,
      categories: [{ name: "Feasts" }, { name: "Plots" }],
      events: [{ ...event, category: 0, otherCategories }]
    })

    expect(
      postCalendarSchema.parse(withOthers({ category: 1, secret: true })).events
    ).toMatchObject([{ category: 0, otherCategories: [{ category: 1, secret: true }] }])
    expect(paths(withOthers({ category: 2 }))).toEqual(["events.0.otherCategories"])
    expect(paths(withOthers({ category: -1 }))).toEqual(["events.0.otherCategories.0.category"])
  })

  it("refuses more than 2000 events", () => {
    const events = Array.from({ length: CALENDAR_EVENTS_MAX + 1 }, () => event)

    expect(paths({ ...calendar, events })).toEqual(["events"])
    expect(paths({ ...calendar, events: events.slice(1) })).toEqual([])
  })
})

describe("calendarEventInputIssues", () => {
  it("points to each event in a category past the ones sent", () => {
    expect(calendarEventInputIssues([{ category: 0 }, {}, { category: 3 }], 2)).toEqual([
      { code: "unknown_category", event: 2, field: "category" }
    ])
    expect(calendarEventInputIssues([{ category: 0 }], 0)).toHaveLength(1)
  })

  it("checks the other categories of each event: known, once each, and ten at most", () => {
    const others = (...indexes: number[]) => indexes.map((category) => ({ category }))
    const issues = (category: number | null, ...indexes: number[]) =>
      calendarEventInputIssues([{ category, otherCategories: others(...indexes) }], 12).map(
        ({ code, field }) => [code, field]
      )

    expect(issues(0, 1, 2)).toEqual([])
    expect(issues(null, 1)).toEqual([])
    expect(issues(0, 1, 12)).toEqual([["unknown_category", "otherCategories"]])
    expect(issues(0, 0)).toEqual([["same_category", "otherCategories"]])
    expect(issues(null, 1, 1)).toEqual([["same_category", "otherCategories"]])
    expect(issues(0, 1, 2, 3, 4, 5, 6, 7, 8, 9)).toEqual([])
    expect(issues(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10)).toEqual([
      ["too_many_categories", "otherCategories"]
    ])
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
        description: "x".repeat(2401),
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

  it("takes up to 10 categories, each once, and adds none to a body without", () => {
    const withIds = (ids: object) => ({ ...body, event: { ...body.event, ...ids } })
    const ids = Array.from({ length: EVENT_CATEGORIES_MAX + 1 }, (_, index) => index + 1)
    const paths = (sent: object) => issuePaths(postEventBodySchema.safeParse(withIds(sent)))

    expect(postEventBodySchema.parse(body).event).not.toHaveProperty("categoryIds")
    expect(paths({ categoryIds: [], secretCategoryIds: [] })).toEqual([])
    expect(paths({ categoryIds: ids.slice(1), secretCategoryIds: ids.slice(1) })).toEqual([])
    expect(paths({ categoryIds: ids, secretCategoryIds: ids })).toEqual([
      "event.categoryIds",
      "event.secretCategoryIds"
    ])
    expect(paths({ categoryIds: [3, 3] })).toEqual(["event.categoryIds"])
  })

  it("accepts the calendar id as a numeric string", () => {
    expect(postEventBodySchema.parse({ ...body, calendarId: "12" }).calendarId).toBe(12)
  })

  it("rejects a calendar id that is not a positive integer", () => {
    expect(postEventBodySchema.safeParse({ ...body, calendarId: "abc" }).success).toBe(false)
    expect(postEventBodySchema.safeParse({ ...body, calendarId: 0 }).success).toBe(false)
  })

  describe("repeat", () => {
    const withRepeat = (repeat: unknown) => ({ ...body, event: { ...body.event, repeat } })

    it("accepts a rule ending never, on a date, or after a number of times", () => {
      expect(postEventBodySchema.safeParse(withRepeat(null)).success).toBe(true)
      expect(postEventBodySchema.safeParse(withRepeat({ unit: "month", every: 1 })).success).toBe(
        true
      )
      expect(
        postEventBodySchema.safeParse(
          withRepeat({ unit: "day", every: 10, until: { day: 1, month: 0, year: -700 } })
        ).success
      ).toBe(true)
      expect(
        postEventBodySchema.safeParse(withRepeat({ unit: "year", every: 2, count: 5 })).success
      ).toBe(true)
    })

    it("rejects an end both on a date and after a number of times", () => {
      const both = withRepeat({
        unit: "year",
        every: 1,
        until: { day: 1, month: 0, year: -700 },
        count: 3
      })

      expect(issuePaths(postEventBodySchema.safeParse(both))).toEqual(["event.repeat.count"])
    })

    it("rejects unknown units and out of range intervals or counts", () => {
      const paths = (repeat: unknown) =>
        issuePaths(postEventBodySchema.safeParse(withRepeat(repeat)))

      expect(paths({ unit: "week", every: 1 })).toEqual(["event.repeat.unit"])
      expect(paths({ unit: "day", every: 0 })).toEqual(["event.repeat.every"])
      expect(paths({ unit: "day", every: 1.5 })).toEqual(["event.repeat.every"])
      expect(paths({ unit: "day", every: 1001 })).toEqual(["event.repeat.every"])
      expect(paths({ unit: "day", every: 1, count: 0 })).toEqual(["event.repeat.count"])
    })
  })
})

describe("patchEventsSchema", () => {
  const parse = (changes: unknown, ids: unknown = [1, 2]) =>
    patchEventsSchema.safeParse({ ids, changes })

  it.each([
    { category: 3 },
    { category: null },
    { hidden: true },
    { hidden: false },
    { location: "Gullhaven" },
    { location: null },
    { category: 3, hidden: false, location: null },
    { shift: { amount: -2, unit: "weeks" } },
    { hidden: true, shift: { amount: 1, unit: "years" } },
    { addCategoryIds: [1, 2], removeCategoryIds: [3] },
    { removeCategoryIds: [3] }
  ])("accepts %j, and adds nothing to it", (changes) => {
    expect(parse(changes).data?.changes).toEqual(changes)
  })

  it("trims the place, and refuses a blank or too long one", () => {
    expect(parse({ location: " Gullhaven " }).data?.changes.location).toBe("Gullhaven")
    expect(issuePaths(parse({ location: "  " }))).toEqual(["changes.location"])
    expect(parse({ location: "x".repeat(EVENT_LOCATION_MAX) }).success).toBe(true)
    expect(issuePaths(parse({ location: "x".repeat(EVENT_LOCATION_MAX + 1) }))).toEqual([
      "changes.location"
    ])
  })

  it("refuses changes that change nothing", () => {
    expect(issuePaths(parse({}))).toEqual(["changes"])
    expect(issuePaths(parse({ hidden: undefined }))).toEqual(["changes"])
    expect(issuePaths(parse({ addCategoryIds: [], removeCategoryIds: [] }))).toEqual(["changes"])
  })

  it("refuses a move of nothing, by part of a unit, too far or by an unknown unit", () => {
    const shift = (amount: number, unit = "days") => issuePaths(parse({ shift: { amount, unit } }))

    expect(shift(0)).toEqual(["changes.shift.amount"])
    expect(shift(1.5)).toEqual(["changes.shift.amount"])
    expect(shift(DATE_SHIFT_MAX)).toEqual([])
    expect(shift(DATE_SHIFT_MAX + 1)).toEqual(["changes.shift.amount"])
    expect(shift(1, "hours")).toEqual(["changes.shift.unit"])
  })

  it("refuses the fields that cannot be changed for several events", () => {
    expect(issuePaths(parse({ hidden: true, title: "Same title" }))).toEqual(["changes"])
  })

  it("refuses a category added and removed, added twice, or more than an event can have", () => {
    const ids = Array.from({ length: EVENT_CATEGORIES_MAX + 1 }, (_, index) => index + 1)

    expect(issuePaths(parse({ addCategoryIds: [1, 2], removeCategoryIds: [2] }))).toEqual([
      "changes.removeCategoryIds"
    ])
    expect(issuePaths(parse({ addCategoryIds: [1, 1] }))).toEqual(["changes.addCategoryIds"])
    expect(issuePaths(parse({ addCategoryIds: ids }))).toEqual(["changes.addCategoryIds"])
    expect(parse({ removeCategoryIds: ids }).success).toBe(true)
  })

  it("refuses a visibility that is neither public nor hidden", () => {
    expect(issuePaths(parse({ hidden: null }))).toEqual(["changes.hidden"])
  })

  it("takes from one event to all those a calendar can hold", () => {
    const ids = Array.from({ length: CALENDAR_EVENTS_LIMIT + 1 }, (_, index) => index + 1)

    expect(issuePaths(parse({ hidden: true }, []))).toEqual(["ids"])
    expect(parse({ hidden: true }, ids.slice(1)).success).toBe(true)
    expect(issuePaths(parse({ hidden: true }, ids))).toEqual(["ids"])
    expect(issuePaths(parse({ hidden: true }, [1, 0]))).toEqual(["ids.1"])
  })
})

describe("deleteEventsSchema", () => {
  it("takes from one event to all those a calendar can hold", () => {
    const ids = Array.from({ length: CALENDAR_EVENTS_LIMIT + 1 }, (_, index) => index + 1)

    expect(deleteEventsSchema.parse({ ids: [4, 2] })).toEqual({ ids: [4, 2] })
    expect(deleteEventsSchema.safeParse({ ids: ids.slice(1) }).success).toBe(true)
    expect(issuePaths(deleteEventsSchema.safeParse({ ids }))).toEqual(["ids"])
    expect(issuePaths(deleteEventsSchema.safeParse({ ids: [] }))).toEqual(["ids"])
    expect(issuePaths(deleteEventsSchema.safeParse({ ids: ["1"] }))).toEqual(["ids.0"])
    expect(issuePaths(deleteEventsSchema.safeParse({}))).toEqual(["ids"])
  })
})

describe("mainCalendarSchema", () => {
  it("takes the id of a calendar", () => {
    expect(mainCalendarSchema.parse({ calendarId: 3 })).toEqual({ calendarId: 3 })
  })

  it.each([0, -1, 1.5, "3", null, undefined])("refuses %s", (calendarId) => {
    expect(issuePaths(mainCalendarSchema.safeParse({ calendarId }))).toEqual(["calendarId"])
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
