import { describe, expect, it } from "vitest"
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import type { RelationshipTarget, TargetEvent } from "@@/models/Relationships"
import { cutLines, imageScale, layMap, MAP_SIZES, wrapText } from "~/utils/character/mapLayout"

const byLetter = (text: string) => text.length
const measure = (text: string) => text.length * 7

const target = (
  type: RelationshipTarget["type"],
  id: number,
  name: string,
  more: Partial<RelationshipTarget> = {}
): RelationshipTarget => ({ type, id, name, isPrivate: false, ...more })
const at = (shown: RelationshipTarget, x = 0, y = 0): MapItem => ({ target: shown, x, y })
const dated = (more: Partial<TargetEvent> = {}): TargetEvent => ({
  date: { day: 1, month: 0, year: 1 },
  writtenDate: "12 Frost 1204",
  repeats: false,
  isOrphaned: false,
  calendar: { id: 1, shortId: "tides", name: "Tides" },
  ...more
})
const link = (
  id: number,
  sourceId: number,
  to: RelationshipTarget,
  name = "sister",
  hidden = false
): MapRelationship => ({ id, sourceId, target: { type: to.type, id: to.id }, name, hidden })
const lay = (items: MapItem[], relationships: MapRelationship[] = [], name = "Crew") =>
  layMap({ name, world: "Léïm", items, relationships }, measure)

describe("imageScale", () => {
  it("doubles a small image, and keeps a large one under what browsers can draw", () => {
    expect(imageScale(1000, 800)).toBe(2)
    for (const [width, height] of [
      [5000, 4000],
      [60_000, 300],
      [300, 60_000],
      [200_000, 200_000]
    ] as const) {
      const scale = imageScale(width, height)
      expect(width * scale).toBeLessThanOrEqual(8192)
      expect(height * scale).toBeLessThanOrEqual(8192)
      expect(width * height * scale * scale).toBeLessThanOrEqual(16_000_001)
    }
  })
})

describe("wrapText", () => {
  it("breaks between words, and after a hyphen", () => {
    expect(wrapText("The siege of Port-Cendre", 12, byLetter)).toEqual([
      "The siege of",
      "Port-Cendre"
    ])
    expect(wrapText("Siege of Port-Cendre", 14, byLetter)).toEqual(["Siege of Port-", "Cendre"])
    expect(wrapText("  one   two ", 20, byLetter)).toEqual(["one two"])
  })

  it("breaks a word that is too long for a line", () => {
    expect(wrapText("a Llanfairpwllgwyngyll b", 8, byLetter)).toEqual([
      "a",
      "Llanfair",
      "pwllgwyn",
      "gyll b"
    ])
  })

  it("leaves room for an icon on the first line only", () => {
    expect(wrapText("one two six", 7, byLetter, 2)).toEqual(["one", "two six"])
    expect(wrapText("seventh", 7, byLetter, 2)).toEqual(["", "seventh"])
  })

  it("gives no line for no text", () => {
    expect(wrapText("", 10, byLetter)).toEqual([])
  })
})

describe("cutLines", () => {
  it("ends with … when lines are missing", () => {
    expect(cutLines(["one", "two"], 2, 5, byLetter)).toEqual(["one", "two"])
    expect(cutLines(["one", "two", "six"], 2, 5, byLetter)).toEqual(["one", "two…"])
    expect(cutLines(["one", "three", "six"], 2, 5, byLetter)).toEqual(["one", "thre…"])
  })
})

describe("layMap", () => {
  const ilse = target("character", 1, "Ilse")
  const mira = target("character", 2, "Mira")

  const isInside = ({ width, height, origin, items, arrows }: ReturnType<typeof lay>) =>
    [...items, ...arrows.flatMap(({ names }) => names)].every(
      (frame) =>
        frame.x + origin.x >= MAP_SIZES.padding &&
        frame.y + origin.y >= MAP_SIZES.padding &&
        frame.x + origin.x + frame.width <= width - MAP_SIZES.padding + 0.001 &&
        frame.y + origin.y + frame.height <= height - MAP_SIZES.padding + 0.001
    )

  it("keeps everything inside the image, wherever it is on the map", () => {
    const long = "a name so long that it is wider than both of them"
    const items = [at(ilse, -900, 4000), at(mira, -900, 4300)]
    const layout = lay(items, [link(1, 1, mira, long), link(2, 2, ilse, long)])
    expect(layout.arrows).toHaveLength(2)
    expect(isInside(layout)).toBe(true)
    expect(isInside(lay([at(ilse, 99_000, -99_000), at(mira, -99_000, 99_000)]))).toBe(true)
  })

  it("is wide enough for its title, which takes several lines when it is long", () => {
    const short = lay([at(ilse)])
    const long = lay([at(ilse)], [], "The crew and its rivals ".repeat(4).trim().slice(0, 80))
    expect(short.width).toBe(long.width)
    expect(short.title).toEqual(["Crew"])
    expect(long.title.length).toBeGreaterThan(1)
    expect(long.height - short.height).toBe((long.title.length - 1) * 38)
    expect(isInside(long)).toBe(true)
  })

  it("gives events and categories the size they have on the page", () => {
    const title = "Feast of the lamplighters, when every house on the quay leaves a light on"
    const [short, feast, category] = lay([
      at(target("event", 1, "Siege", { event: dated() })),
      at(target("event", 2, title, { event: dated({ repeats: true }) })),
      at(target("category", 1, "rebels"))
    ]).items
    expect([short!.width, feast!.width, category!.width]).toEqual([144, 192, 144])
    expect(feast!.lines).toHaveLength(3)
    expect(feast!.lines[2]).toMatch(/…$/)
    expect(short!.dateLines).toEqual(["12 Frost 1204"])
    expect(category!.lines).toEqual(["Rebels"])
  })

  it("has a closed eye on what is private, not on a lost date", () => {
    const { items } = lay([
      at(target("character", 1, "Grey", { isPrivate: true })),
      at(target("event", 1, "Pact", { isPrivate: true, event: dated() })),
      at(target("event", 2, "Wreck", { isPrivate: true, event: dated({ isOrphaned: true }) })),
      at(ilse)
    ])
    expect(items.map(({ hasEye }) => hasEye)).toEqual([true, true, false, false])
  })

  it("draws no arrow towards what is not there", () => {
    expect(lay([at(ilse)], [link(1, 1, mira), link(2, 2, ilse)]).arrows).toEqual([])
  })
})
