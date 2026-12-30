import type { H3Event } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { invalidBodyError } from "@@/server/utils/request/apiErrors"
import { validBody } from "@@/server/utils/request/requestBody"

describe("validBody", () => {
  let body: unknown
  const read = () =>
    validBody({} as H3Event, z.object({ name: z.string().trim().min(1), size: z.number() }))

  beforeEach(() => {
    vi.stubGlobal("readValidatedBody", async (_: H3Event, check: (body: unknown) => unknown) =>
      check(body)
    )
    vi.stubGlobal("createError", (error: object) => error)
    vi.stubGlobal("invalidBodyError", invalidBodyError)
  })
  afterEach(() => vi.unstubAllGlobals())

  it("gives the body as the schema changes it, without unknown fields", async () => {
    body = { name: " Vesk ", size: 3, other: true }
    expect(await read()).toEqual({ name: "Vesk", size: 3 })
  })

  it("refuses a body that does not follow the schema, with every issue", async () => {
    body = { name: " " }
    await expect(read()).rejects.toMatchObject({
      statusCode: 401,
      data: { errors: [{ path: ["name"] }, { path: ["size"] }] }
    })
  })

  it.each([undefined, null, "text"])("refuses %o", async (given) => {
    body = given
    await expect(read()).rejects.toMatchObject({ statusCode: 401 })
  })
})
