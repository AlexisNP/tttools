import { describe, expect, it } from "vitest"
import { mainFirst, nextMainCalendar } from "~/utils/calendar/mainCalendar"

const list = (main?: number, ids = [3, 1, 2]) => ids.map((id) => ({ id, isMain: id === main }))
const ids = (calendars: { id: number }[]) => calendars.map(({ id }) => id)

describe("mainFirst", () => {
  it("puts the main calendar first, the others from oldest to newest", () => {
    expect(ids(mainFirst(list(3)))).toEqual([3, 1, 2])
    expect(ids(mainFirst(list(2)))).toEqual([2, 1, 3])
  })

  it("keeps a list without a main calendar from oldest to newest", () => {
    expect(ids(mainFirst(list()))).toEqual([1, 2, 3])
    expect(ids(mainFirst([{ id: 2 }, { id: 1 }]))).toEqual([1, 2])
  })

  it("leaves the list it is given as it was", () => {
    const calendars = list(2)
    mainFirst(calendars)
    expect(ids(calendars)).toEqual([3, 1, 2])
  })
})

describe("nextMainCalendar", () => {
  it("is the oldest calendar left", () => {
    const calendars = list(1)
    expect(nextMainCalendar(calendars, calendars[1]!)?.id).toBe(2)
  })

  it("is none for another calendar, nor for a lone one", () => {
    const calendars = list(1)
    expect(nextMainCalendar(calendars, calendars[0]!)).toBeUndefined()
    const lone = list(1, [1])
    expect(nextMainCalendar(lone, lone[0]!)).toBeUndefined()
  })
})
