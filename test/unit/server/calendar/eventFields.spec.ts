import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import * as linkedCategories from "@@/server/utils/category/linkedCategories"

const feast = { id: 1, name: "Feast", hidden: false }
const war = { id: 2, name: "War", hidden: false }
const plot = { id: 3, name: "Arson", hidden: false }

describe("toSentEvent", () => {
  let toSentEvent: typeof import("@@/server/utils/calendar/eventFields").toSentEvent

  beforeAll(async () => {
    vi.stubGlobal("CATEGORY_FIELDS", "id")
    vi.stubGlobal("toSentCategories", linkedCategories.toSentCategories)
    ;({ toSentEvent } = await import("@@/server/utils/calendar/eventFields"))
  })
  afterAll(() => vi.unstubAllGlobals())

  const link = (category: object | null, secret = false) =>
    ({ secret, category }) as linkedCategories.StoredCategoryLink

  it("sends the other categories by name, telling only which ones are secret", () => {
    expect(
      toSentEvent({
        id: 7,
        category: feast,
        categoryLinks: [link(war), link(null), link(plot, true)]
      })
    ).toEqual({ id: 7, category: feast, secondaryCategories: [{ ...plot, secret: true }, war] })
  })

  it("gives an event without a main category the first one shown, never a secret one", () => {
    expect(
      toSentEvent({ category: null, categoryLinks: [link(war), link(feast), link(plot, true)] })
    ).toEqual({ category: feast, secondaryCategories: [{ ...plot, secret: true }, war] })
    expect(toSentEvent({ category: null, categoryLinks: [link(plot, true)] })).toEqual({
      category: null,
      secondaryCategories: [{ ...plot, secret: true }]
    })
  })

  it("never sends the main category twice", () => {
    expect(toSentEvent({ category: war, categoryLinks: [link(war), link(feast)] })).toEqual({
      category: war,
      secondaryCategories: [feast]
    })
  })
})
