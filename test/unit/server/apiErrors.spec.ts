import { describe, expect, it } from "vitest"
import { z } from "zod"
import { schemaIssues } from "@@/server/utils/apiErrors"

describe("schemaIssues", () => {
  const schema = z.object({
    name: z.string().min(1),
    months: z.array(z.object({ days: z.number().int().positive() }))
  })

  it("lists each issue with its path, code and message", () => {
    const { error } = schema.safeParse({ name: "", months: [{ days: 3 }, { days: -1 }] })

    expect(schemaIssues(error!)).toEqual([
      { path: ["name"], code: "too_small", message: expect.any(String) },
      { path: ["months", 1, "days"], code: "too_small", message: expect.any(String) }
    ])
  })

  it("keeps nothing else from the issues", () => {
    const { error } = schema.safeParse({ name: 4, months: [] })

    expect(Object.keys(schemaIssues(error!)[0]!)).toEqual(["path", "code", "message"])
  })
})
