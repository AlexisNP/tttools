import type { SupabaseClient } from "@supabase/supabase-js"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { unknownError } from "@@/server/utils/request/apiErrors"
import { removeImages, replaceImage } from "@@/server/utils/storage/images"

const failure = { message: "refused" }

function storage(stored: string[], fails: { upload?: boolean; list?: boolean } = {}) {
  const files = new Set(stored)
  const bucket = {
    upload: vi.fn(async (path: string) => {
      if (fails.upload) return { error: failure }
      files.add(path)
      return { error: null }
    }),
    list: vi.fn(async (folder: string) =>
      fails.list
        ? { data: null, error: failure }
        : {
            data: [...files]
              .filter((path) => path.startsWith(`${folder}/`))
              .map((path) => ({ name: path.split("/")[1]! })),
            error: null
          }
    ),
    remove: vi.fn(async (paths: string[]) => {
      for (const path of paths) files.delete(path)
      return { error: null }
    })
  }
  const from = vi.fn(() => bucket)
  return { client: { storage: { from } } as unknown as SupabaseClient, files, bucket, from }
}

beforeEach(() => {
  vi.stubGlobal("createError", (error: object) => error)
  vi.stubGlobal("unknownError", unknownError)
  vi.spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("replaceImage", () => {
  const image = { data: Buffer.from("x"), type: "image/jpeg" as const }

  it("stores the image, saves its path, then deletes the folder's other files", async () => {
    const { client, files, from } = storage(["7/old.png", "7/lost.png", "8/other.png"])
    const save = vi.fn(async (path: string) => ({ path }))

    const { path } = await replaceImage(client, "maps", 7, image, save)

    expect(path).toMatch(/^7\/[0-9a-f-]{36}\.jpg$/)
    expect([...files].sort()).toEqual([path, "8/other.png"].sort())
    expect(from).toHaveBeenCalledWith("maps")
  })

  it("takes the new file back when its path cannot be saved, and keeps the old one", async () => {
    const { client, files } = storage(["7/old.png"])
    const save = () => Promise.reject(failure)

    await expect(replaceImage(client, "maps", 7, image, save)).rejects.toMatchObject({
      status: 500
    })
    expect([...files]).toEqual(["7/old.png"])
  })

  it("saves nothing when the file cannot be stored", async () => {
    const { client, files } = storage(["7/old.png"], { upload: true })
    const save = vi.fn()

    await expect(replaceImage(client, "maps", 7, image, save)).rejects.toMatchObject({
      status: 500
    })
    expect(save).not.toHaveBeenCalled()
    expect([...files]).toEqual(["7/old.png"])
  })
})

describe("removeImages", () => {
  it("empties the folder, and no other", async () => {
    const { client, files } = storage(["7/a.png", "7/b.png", "70/c.png"])
    await removeImages(client, "maps", 7)
    expect([...files]).toEqual(["70/c.png"])
  })

  it("asks for nothing to be deleted in an empty folder", async () => {
    const { client, bucket } = storage([])
    await removeImages(client, "maps", 7)
    expect(bucket.remove).not.toHaveBeenCalled()
  })

  it("never throws", async () => {
    const { client, bucket } = storage(["7/a.png"], { list: true })
    await expect(removeImages(client, "maps", 7)).resolves.toBeUndefined()
    expect(bucket.remove).not.toHaveBeenCalled()
  })
})
