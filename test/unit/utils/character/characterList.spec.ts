import { describe, expect, it } from "vitest"
import type { Character } from "@@/models/Characters"
import { filterCharacters, groupCharacters, sortCharacters } from "~/utils/character/characterList"

const character = (id: number, name: string, extra: Partial<Character> = {}): Character => ({
  id,
  shortId: `c${id}`,
  name,
  hidden: false,
  ...extra
})
const names = (characters: Character[]) => characters.map(({ name }) => name)

describe("filterCharacters", () => {
  const characters = [
    character(1, "Élise Brûlefer", { description: "Forgeronne" }),
    character(2, "Orsel", { description: "Leads the salt caravans", hidden: true }),
    character(3, "Tobin", { description: null })
  ]
  const filter = (query: string, visibility: "all" | "public" | "private" = "all") =>
    names(filterCharacters(characters, { query, visibility, category: "all" }))

  it("searches the name and the summary, without accents or capitals", () => {
    expect(filter("elise brule")).toEqual(["Élise Brûlefer"])
    expect(filter("CARAVAN")).toEqual(["Orsel"])
    expect(filter("  ")).toHaveLength(3)
    expect(filter("nobody")).toEqual([])
  })

  it("does not join the name and the summary", () => {
    expect(filter("orsel leads")).toEqual([])
  })

  it("keeps the public or the private ones", () => {
    expect(filter("", "public")).toEqual(["Élise Brûlefer", "Tobin"])
    expect(filter("", "private")).toEqual(["Orsel"])
    expect(filter("tobin", "private")).toEqual([])
  })

  it("counts the characters of a private category as private", () => {
    const sorted = [
      character(1, "Ilse", { categories: [{ id: 1, name: "sailors", hidden: false }] }),
      character(2, "Hask", { categories: [{ id: 2, name: "traitors", hidden: true }] })
    ]
    const kept = (visibility: "public" | "private") =>
      names(filterCharacters(sorted, { query: "", visibility, category: "all" }))
    expect(kept("public")).toEqual(["Ilse"])
    expect(kept("private")).toEqual(["Hask"])
  })

  it("keeps one category, or the characters without one", () => {
    const sorted = [
      character(1, "Ilse", {
        categories: [
          { id: 1, name: "sailors" },
          { id: 3, name: "smiths" }
        ]
      }),
      character(2, "Hask", { categories: [] }),
      character(3, "Tobin")
    ]
    const kept = (category: "all" | "none" | number) =>
      names(filterCharacters(sorted, { query: "", visibility: "all", category }))
    expect(kept("all")).toHaveLength(3)
    expect(kept("none")).toEqual(["Hask", "Tobin"])
    expect(kept(1)).toEqual(["Ilse"])
    expect(kept(3)).toEqual(["Ilse"])
    expect(kept(2)).toEqual([])
  })
})

describe("sortCharacters", () => {
  const characters = [
    character(4, "Guard 10", { updatedAt: "2026-12-01T10:00:00+00:00" }),
    character(3, "zed", { updatedAt: "2026-12-03T10:00:00+00:00" }),
    character(2, "Étienne", { updatedAt: "2026-12-02T10:00:00.5+00:00" }),
    character(1, "Guard 2", { updatedAt: "2026-12-02T10:00:00.5+00:00" })
  ]

  it("goes by name, accents, capitals and numbers in their place", () => {
    expect(names(sortCharacters(characters, "name", "fr"))).toEqual([
      "Étienne",
      "Guard 2",
      "Guard 10",
      "zed"
    ])
  })

  it("puts the last edited first, then goes by name", () => {
    expect(names(sortCharacters(characters, "edit", "en"))).toEqual([
      "zed",
      "Étienne",
      "Guard 2",
      "Guard 10"
    ])
  })

  it("keeps the order of namesakes stable, and the list as it was", () => {
    const twins = [character(9, "Ana"), character(8, "ana")]
    expect(sortCharacters(twins, "name", "en").map(({ id }) => id)).toEqual([8, 9])
    expect(twins[0]!.id).toBe(9)
  })
})

describe("groupCharacters", () => {
  const sailors = { id: 1, name: "sailors" }
  const characters = [character(1, "Ilse", { categories: [sailors] }), character(2, "Hask")]

  it("groups by category, or makes a single group in the other orders", () => {
    const keys = (order: "category" | "name" | "edit") =>
      groupCharacters(characters, [sailors], order).map(({ key, items }) => [key, names(items)])
    expect(keys("category")).toEqual([
      ["none", ["Hask"]],
      [1, ["Ilse"]]
    ])
    expect(keys("name")).toEqual([["all", ["Ilse", "Hask"]]])
    expect(keys("edit")).toEqual([["all", ["Ilse", "Hask"]]])
    expect(groupCharacters([], [sailors], "name")).toEqual([])
  })
})
