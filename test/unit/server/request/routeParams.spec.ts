import type { H3Event } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { schemaIssues, validationError } from "@@/server/utils/request/apiErrors"
import { idParamsSchema, validParams } from "@@/server/utils/request/routeParams"

describe("validParams", () => {
  let params: Record<string, string>
  const read = (schema: z.ZodType = idParamsSchema) =>
    validParams({} as H3Event, schema, "Wrong address.")

  beforeEach(() => {
    vi.stubGlobal("getRouterParams", () => params)
    vi.stubGlobal("createError", (error: object) => error)
    vi.stubGlobal("schemaIssues", schemaIssues)
    vi.stubGlobal("validationError", validationError)
  })
  afterEach(() => vi.unstubAllGlobals())

  it("gives the id as a number", () => {
    params = { id: "42" }
    expect(read()).toEqual({ id: 42 })
  })

  it("follows the schema it is given", () => {
    params = { section: "legal" }
    expect(read(z.object({ section: z.enum(["legal"]) }))).toEqual({ section: "legal" })
  })

  it.each([{ id: "0" }, { id: "-3" }, { id: "1.5" }, { id: "abc" }, {}])("refuses %o", (given) => {
    params = given as Record<string, string>
    let refusal: unknown
    try {
      read()
    } catch (error) {
      refusal = error
    }
    expect(refusal).toMatchObject({
      statusCode: 401,
      message: "Wrong address.",
      data: { errors: [{ path: ["id"], code: expect.any(String) }] }
    })
  })
})
