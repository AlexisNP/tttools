import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarCurrentDate } from "#components"
import { calendar } from "../../fixtures"

describe("current date", () => {
  it("shows the year in its era, with the era in full as a tooltip", async () => {
    // Today is 10 Secundo 5, year 3 of the Moons
    useCalendar().setActiveCalendar(
      calendar({
        eras: [
          {
            name: "Âge des Lunes",
            acronym: "AL",
            start: { day: 1, month: 0, year: 3 },
            resetYears: true,
            endsYear: false
          }
        ]
      })
    )
    const heading = (await mountSuspended(CalendarCurrentDate)).find("h1")

    expect(heading.text()).toBe("10 Secundo 3 AL")
    expect(heading.attributes("title")).toBe("Era: Âge des Lunes (AL)")
  })

  it("has no tooltip outside every era", async () => {
    useCalendar().setActiveCalendar(calendar())
    const heading = (await mountSuspended(CalendarCurrentDate)).find("h1")

    expect(heading.text()).toBe("10 Secundo 5")
    expect(heading.attributes("title")).toBeUndefined()
  })
})
