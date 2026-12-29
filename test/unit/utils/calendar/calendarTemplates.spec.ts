import { describe, expect, it } from "vitest"
import { calendarTemplates } from "#shared/utils/calendar/templates"
import {
  matchingTemplates,
  searchableText,
  templateFacts
} from "~/utils/calendar/calendarTemplates"

const ids = (query: string) => matchingTemplates(calendarTemplates, query).map(({ id }) => id)

describe("searchableText", () => {
  it("drops case and accents", () => {
    expect(searchableText("Révolution Française")).toBe("revolution francaise")
    expect(searchableText("Selûne, Faerûn")).toBe("selune, faerun")
  })
})

describe("matchingTemplates", () => {
  it("matches every word of the query in names, settings and keywords, in either language", () => {
    expect(ids("")).toHaveLength(calendarTemplates.length)
    expect(ids("   ")).toHaveLength(calendarTemplates.length)
    expect(ids("grégorien")).toEqual(["gregorian"])
    expect(ids("gregorien")).toEqual(["gregorian"])
    expect(ids("eberron")).toEqual(["galifar"])
    expect(ids("critical role")).toEqual(["exandria"])
    expect(ids("ALEATOIRE")).toEqual(["random"])
    expect(ids("calendrier harptos")).toEqual(["harptos"])
    expect(ids("harptos eberron")).toEqual([])
  })
})

describe("templateFacts", () => {
  it("counts regular months, weekdays and moons of the calendar built", () => {
    const harptos = calendarTemplates.find(({ id }) => id === "harptos")!
    expect(templateFacts(harptos, "en")).toEqual({
      color: "amber",
      months: 12,
      weekLength: 10,
      moons: 1
    })
  })

  it("gives the random template the same facts each time", () => {
    const random = calendarTemplates.find(({ id }) => id === "random")!
    expect(templateFacts(random, "en")).toEqual(templateFacts(random, "en"))
  })
})
