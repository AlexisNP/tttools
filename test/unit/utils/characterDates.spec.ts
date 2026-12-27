import { describe, expect, it } from "vitest"
import { cardDates } from "~/utils/characterDates"

const inYear = (year: number) => ({ day: 1, month: -1, year })

describe("cardDates", () => {
  it("names the years a card shows", () => {
    expect(cardDates({ birth: inYear(1377), death: inYear(1449) })).toEqual({
      key: "lived",
      years: { birth: 1377, death: 1449 }
    })
    expect(cardDates({ birth: inYear(0), death: null })).toEqual({
      key: "bornIn",
      years: { year: 0 }
    })
    expect(cardDates({ death: inYear(-20) })).toEqual({ key: "diedIn", years: { year: -20 } })
    expect(cardDates({ birth: null, death: null })).toBeNull()
  })
})
