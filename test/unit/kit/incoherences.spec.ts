import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { INCOHERENCE_GROUPS, INCOHERENCES } from "~/kit/incoherences"

/** The names in backticks in an entry's detail */
function namesIn(detail: string): string[] {
  return [...detail.matchAll(/`([^`]+)`/g)].map((match) => match[1]!)
}

const lines = new Map<string, string[]>()
function lineAt(file: string, line: number): string | undefined {
  if (!lines.has(file)) lines.set(file, readFileSync(resolve(file), "utf8").split("\n"))
  return lines.get(file)![line - 1]
}

describe("INCOHERENCES", () => {
  it("has unique ids, and groups the kit knows", () => {
    const ids = INCOHERENCES.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const entry of INCOHERENCES) expect(INCOHERENCE_GROUPS).toContain(entry.group)
  })

  describe.each(INCOHERENCES)("$id", (entry) => {
    it("names what it is about, and where", () => {
      expect(namesIn(entry.detail)).not.toHaveLength(0)
      expect(entry.places).not.toHaveLength(0)
    })

    it.each(entry.places)("%s still holds one of the names", (place) => {
      const [, file, line] = place.match(/^(.+):(\d+)$/) ?? []
      expect(file, `${place} is not a file:line`).toBeDefined()

      const text = lineAt(file!, Number(line))
      expect(text, `${place} is past the end of the file`).toBeDefined()
      const found = namesIn(entry.detail).filter((name) => text!.includes(name))
      expect(found, `${place}: ${text!.trim()}`).not.toHaveLength(0)
    })
  })
})
