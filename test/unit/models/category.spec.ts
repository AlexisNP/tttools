import { describe, expect, it } from "vitest"
import {
  CATEGORY_NAME_MAX,
  calendarCategorySchema,
  categoryIssues,
  categoryNameKey,
  isPrivateEvent,
  sortCategories
} from "@@/models/Category"

describe("calendarCategorySchema", () => {
  it("trims the name, and defaults to a public black category", () => {
    expect(calendarCategorySchema.parse({ name: "  Naissance " })).toEqual({
      name: "Naissance",
      color: "black",
      hidden: false
    })
  })

  it("keeps the id, colour and hidden flag", () => {
    expect(
      calendarCategorySchema.parse({ id: 3, name: "Décès", color: "lime", hidden: true })
    ).toEqual({ id: 3, name: "Décès", color: "lime", hidden: true })
  })

  it("gives older rows without a colour the default one", () => {
    expect(calendarCategorySchema.parse({ name: "Décès", color: null }).color).toBe("black")
  })

  it("refuses blank or long names, unknown colours and bad ids", () => {
    const fails = (category: unknown) => !calendarCategorySchema.safeParse(category).success

    expect(fails({ name: "   " })).toBe(true)
    expect(fails({ name: "a".repeat(CATEGORY_NAME_MAX + 1) })).toBe(true)
    expect(fails({ name: "a".repeat(CATEGORY_NAME_MAX) })).toBe(false)
    expect(fails({ name: "Décès", color: "mauve" })).toBe(true)
    expect(fails({ id: 0, name: "Décès" })).toBe(true)
    expect(fails({ id: 1.5, name: "Décès" })).toBe(true)
    expect(fails({ name: "Décès", hidden: "yes" })).toBe(true)
  })
})

describe("categoryIssues", () => {
  it("finds nothing in distinct categories", () => {
    expect(categoryIssues([])).toEqual([])
    expect(
      categoryIssues([{ id: 1, name: "Naissance" }, { id: 2, name: "Décès" }, { name: "Fête" }])
    ).toEqual([])
  })

  it("flags names already used, trimmed and ignoring case, after the first", () => {
    expect(
      categoryIssues([{ name: "Naissance" }, { name: "Décès" }, { name: " naissance " }])
    ).toEqual([{ code: "same_name", category: 2, field: "name" }])
    expect(categoryIssues([{ name: "Fête" }, { name: "FÊTE" }, { name: "fête" }])).toEqual([
      { code: "same_name", category: 1, field: "name" },
      { code: "same_name", category: 2, field: "name" }
    ])
  })

  it("does not compare blank names (the schema refuses them)", () => {
    expect(categoryIssues([{ name: "" }, { name: " " }])).toEqual([])
  })

  it("flags ids sent twice", () => {
    expect(
      categoryIssues([
        { id: 4, name: "Naissance" },
        { id: 4, name: "Décès" }
      ])
    ).toEqual([{ code: "same_id", category: 1, field: "id" }])
  })
})

describe("categoryNameKey", () => {
  it("trims and lowercases", () => {
    expect(categoryNameKey("  Décès ")).toBe("décès")
  })
})

describe("sortCategories", () => {
  it("sorts by name, ignoring case and accents, without changing the list", () => {
    const categories = [{ name: "fête" }, { name: "Décès" }, { name: "Élection" }, { name: "Bal" }]

    expect(sortCategories(categories).map((c) => c.name)).toEqual([
      "Bal",
      "Décès",
      "Élection",
      "fête"
    ])
    expect(categories[0]!.name).toBe("fête")
  })
})

describe("isPrivateEvent", () => {
  it("is private when hidden, or when its category is", () => {
    expect(isPrivateEvent({})).toBe(false)
    expect(isPrivateEvent({ hidden: false, category: { name: "Décès" } })).toBe(false)
    expect(isPrivateEvent({ hidden: true })).toBe(true)
    expect(isPrivateEvent({ category: { name: "Décès", hidden: true } })).toBe(true)
    expect(isPrivateEvent({ category: null })).toBe(false)
  })
})
