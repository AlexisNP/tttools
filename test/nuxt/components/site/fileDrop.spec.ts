import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { InputFileDrop } from "#components"
import { byTestId, text } from "../../helpers"

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const props = { label: "Choose a file", hint: "Exported from the app.", testId: "some-import" }
const file = (name: string) => new File(["{}"], name)

async function mountDrop(extra: object = {}) {
  mounted = await mountSuspended(InputFileDrop, {
    props: { ...props, ...extra },
    attachTo: document.body
  })
}
const tile = () => byTestId<HTMLButtonElement>("some-import")!
const received = () => ((mounted!.emitted("file") ?? []) as [File][]).map(([{ name }]) => name)

function drag(type: "dragover" | "dragleave" | "drop", ...files: File[]) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, "dataTransfer", { value: { files } })
  tile().dispatchEvent(event)
  return event
}
function pick(...files: File[]) {
  const input = byTestId<HTMLInputElement>("some-import-input")!
  Object.defineProperty(input, "files", { value: files, configurable: true })
  input.dispatchEvent(new Event("change"))
}

describe("the tile that takes a file", () => {
  it("gives the file picked, or the first one dropped", async () => {
    await mountDrop()
    for (const shown of [props.label, props.hint, ".json", ".zip"]) {
      expect(text(tile())).toContain(shown)
    }

    pick(file("picked.zip"))
    pick()
    expect(drag("drop", file("dropped.json"), file("second.json")).defaultPrevented).toBe(true)
    drag("drop")
    expect(received()).toEqual(["picked.zip", "dropped.json"])
  })

  it("lights up while a file is over it", async () => {
    await mountDrop()
    const isLit = async () => {
      await nextTick()
      return tile().classList.contains("bg-muted")
    }
    expect(drag("dragover").defaultPrevented).toBe(true)
    expect(await isLit()).toBe(true)
    drag("dragleave")
    expect(await isLit()).toBe(false)
    drag("dragover")
    drag("drop", file("a.zip"))
    expect(await isLit()).toBe(false)
  })

  it.each([
    ["loading", { loading: true, loadingText: "Reading…" }],
    ["disabled", { disabled: true }]
  ])("takes nothing while %s", async (_, extra) => {
    await mountDrop(extra)
    expect(tile().disabled).toBe(true)
    drag("dragover")
    await nextTick()
    expect(tile().classList.contains("bg-muted")).toBe(false)
    pick(file("a.zip"))
    drag("drop", file("b.zip"))
    expect(received()).toEqual([])
    expect(byTestId("some-importing") !== null).toBe("loading" in extra)
    expect(text(tile()).includes("Reading…")).toBe("loading" in extra)
  })
})
