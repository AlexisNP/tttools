import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody, readMultipartFormData } from "h3"
import { defineComponent, h } from "vue"
import type { ImportPlan } from "~/utils/character/characterExport"
import { useToast } from "~/components/ui/toast"

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
async function setup() {
  let api!: ReturnType<typeof useCharacterImport>
  mounted = await mountSuspended(
    defineComponent({
      setup() {
        api = useCharacterImport()
        return () => h("div")
      }
    })
  )
  return api
}

const plan = (portraits: ImportPlan["portraits"]) =>
  ({
    body: { categories: [], characters: portraits.map(() => ({})) },
    portraits
  }) as unknown as ImportPlan
const image = (content: string) => new Blob([content], { type: "image/png" })
const imagesOf = (...paths: string[]) => new Map(paths.map((path) => [path, image(path)]))
const banned = () =>
  createError({
    statusCode: 403,
    data: { errors: [{ path: [], code: "account_banned", message: "" }] }
  })
const isHeld = () => {
  const event = new Event("beforeunload", { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

let received: { id: number; type?: string; content?: string }[] = []
let portraitAnswer: (id: number) => unknown

beforeEach(() => {
  received = []
  portraitAnswer = () => ({})
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async (blob: Blob) => {
      if ((await blob.text()).includes("broken")) throw new Error("unreadable")
      return { close: () => {} }
    })
  )
  registerEndpoint("/api/worlds/7/characters", {
    method: "POST",
    handler: async (event) => ({
      ids: (await readBody(event)).characters.map((_: object, index: number) => index + 101)
    })
  })
  for (let id = 101; id <= 112; id++) {
    registerEndpoint(`/api/characters/${id}/portrait`, {
      method: "POST",
      handler: async (event) => {
        const part = (await readMultipartFormData(event))?.find(({ name }) => name === "portrait")
        received.push({ id, type: part?.type, content: part?.data.toString() })
        return portraitAnswer(id)
      }
    })
  }
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.unstubAllGlobals()
  useToast().dismiss()
})

describe("withSafeSections", () => {
  it("drops what the section editor cannot hold, and keeps links", async () => {
    const file = await withSafeSections({
      format: "leim-tools/characters",
      characters: [
        {
          name: "Mira",
          sections: [
            {
              title: "Story",
              content:
                '<p onclick="steal()">Born <strong>here</strong><script>steal()</script></p><img src="x" onerror="steal()"><p><a href="javascript:steal()">bad</a> <a href="/characters/a1">good</a></p>'
            },
            { title: "Empty", content: "" },
            { title: "Wrong", content: 4 },
            null
          ]
        },
        { name: "Joss" },
        null
      ]
    })
    const { characters } = file as {
      characters: ({ sections?: ({ content: unknown } | null)[] } | null)[]
    }
    const [story, ...others] = characters[0]!.sections!
    expect(story!.content).toContain("<strong>here</strong>")
    expect(story!.content).toContain('href="/characters/a1"')
    for (const gone of ["steal", "script", "onclick", "<img"]) {
      expect(story!.content).not.toContain(gone)
    }
    expect(others.map((section) => section?.content)).toEqual(["", 4, undefined])
    expect(characters.slice(1)).toEqual([{ name: "Joss" }, null])
  })

  it("leaves alone what is not a characters file", async () => {
    for (const file of [null, 3, [], { characters: "many" }, { characters: [{ sections: 2 }] }]) {
      expect(await withSafeSections(file)).toBe(file)
    }
  })
})

describe("useCharacterImport", () => {
  it("creates the characters, then sends each portrait to its own", async () => {
    const { importCharacters, isImporting, portraits } = await setup()
    const seen: unknown[] = []
    watch(portraits, (value) => seen.push(value && { ...value }), { flush: "sync" })
    expect(isHeld()).toBe(false)

    const done = importCharacters(
      7,
      plan(["portraits/2.png", null, "portraits/1.png"]),
      imagesOf("portraits/1.png", "portraits/2.png")
    )
    expect(isImporting.value).toBe(true)
    expect(isHeld()).toBe(true)

    expect(await done).toEqual({ created: 3, failedPortraits: 0, isBanned: false })
    expect(received.toSorted((a, b) => a.id - b.id)).toEqual([
      { id: 101, type: "image/png", content: "portraits/2.png" },
      { id: 103, type: "image/png", content: "portraits/1.png" }
    ])
    expect(seen).toEqual([
      { done: 0, total: 2 },
      { done: 1, total: 2 },
      { done: 2, total: 2 },
      null
    ])
    expect(isImporting.value).toBe(false)
    expect(isHeld()).toBe(false)
  })

  it("counts the portraits that are missing, unreadable or refused", async () => {
    portraitAnswer = (id) => {
      if (id === 103) throw createError({ statusCode: 500 })
      return {}
    }
    const { importCharacters } = await setup()
    const result = await importCharacters(
      7,
      plan(["gone.png", "broken.png", "refused.png", "good.png"]),
      imagesOf("broken.png", "refused.png", "good.png")
    )
    expect(result).toEqual({ created: 4, failedPortraits: 3, isBanned: false })
    expect(received.map(({ id }) => id).toSorted()).toEqual([103, 104])
  })

  it("stops sending portraits once the account is banned, and says it once", async () => {
    portraitAnswer = () => {
      throw banned()
    }
    const { importCharacters } = await setup()
    const paths = Array.from({ length: 12 }, (_, index) => `portraits/${index}.png`)
    const result = await importCharacters(7, plan(paths), imagesOf(...paths))

    expect(result).toEqual({ created: 12, failedPortraits: 12, isBanned: true })
    expect(received).toHaveLength(4)
    expect(useToast().toasts.value.filter(({ open }) => open)).toHaveLength(1)
  })

  it("rejects when the characters cannot be created, and lets the page go", async () => {
    registerEndpoint("/api/worlds/8/characters", {
      method: "POST",
      handler: () => {
        throw createError({ statusCode: 500 })
      }
    })
    const { importCharacters, isImporting } = await setup()
    await expect(importCharacters(8, plan(["a.png"]), imagesOf("a.png"))).rejects.toThrow()
    expect(isImporting.value).toBe(false)
    expect(received).toEqual([])
    expect(isHeld()).toBe(false)
  })
})
