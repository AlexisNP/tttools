import { beforeEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarEventCard, CalendarSearchListsCharacterCallout } from "#components"
import { calendar } from "../../fixtures"

const ADDRESS = "https://leim.example/wiki/moissons"
const REFUSED = ["javascript:alert(1)", "ftp://leim.example/moissons", "moissons", undefined]

const date = { day: 10, month: 1, year: 5 }
const mountEvent = (wiki?: string) =>
  mountSuspended(CalendarEventCard, { props: { event: { title: "Plot", startDate: date, wiki } } })
const mountCharacter = (wiki?: string) =>
  mountSuspended(CalendarSearchListsCharacterCallout, {
    props: {
      character: { id: 1, shortId: "aria", name: "Aria", hidden: false, birth: date, wiki }
    }
  })

beforeEach(() => {
  useCalendar().setActiveCalendar(calendar())
})

describe.each([
  ["an event", mountEvent],
  ["a character", mountCharacter]
])("the wiki link of %s", (_, mount) => {
  it("leads to a web address", async () => {
    expect((await mount(ADDRESS)).get("a").attributes("href")).toBe(ADDRESS)
  })

  it.each(REFUSED)("is not shown for %s", async (wiki) => {
    expect((await mount(wiki)).find("a").exists()).toBe(false)
  })
})
