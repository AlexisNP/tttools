import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { schemaIssues, writeError } from "@@/server/utils/request/apiErrors"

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

describe("writeError", () => {
  beforeAll(() => vi.stubGlobal("createError", (error: object) => error))
  afterAll(() => vi.unstubAllGlobals())

  it("tells when the database refuses one more row", () => {
    expect(writeError({ message: "too_many_rows" }, "Refused")).toMatchObject({
      statusCode: 401,
      data: { errors: [{ path: [], code: "too_many_rows", message: expect.any(String) }] }
    })
  })

  it.each([{ message: "permission denied" }, {}, null, undefined])(
    "says nothing of any other error: %o",
    (error) => {
      expect(writeError(error, "Refused")).toMatchObject({ status: 500, message: "Refused" })
    }
  )
})
