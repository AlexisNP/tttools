import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { WorldInputBanner } from "#components"
import type { FormBanner } from "~/utils/worldBannerForm"

// happy-dom cannot decode images (no createImageBitmap): the shrinking is replaced, the rest is real
const { prepareWorldBanner } = vi.hoisted(() => ({ prepareWorldBanner: vi.fn() }))
vi.mock("~/utils/worldBannerForm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/utils/worldBannerForm")>()),
  prepareWorldBanner
}))

const MIB = 1024 * 1024
const image = (size = 1024, type = "image/webp") => new Blob([new Uint8Array(size)], { type })

beforeEach(() => {
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => "blob:test/preview")
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  prepareWorldBanner.mockReset()
  document.body.innerHTML = ""
})

describe("banner input", () => {
  async function mountInput(modelValue: FormBanner = { kind: "none" }) {
    const updates: FormBanner[] = []
    const wrapper = await mountSuspended(WorldInputBanner, {
      props: {
        modelValue,
        "onUpdate:modelValue": (value: FormBanner) => {
          updates.push(value)
          void wrapper.setProps({ modelValue: value })
        }
      }
    })
    return { wrapper, updates }
  }

  /** Picks a file in the hidden file input */
  async function pick(wrapper: Awaited<ReturnType<typeof mountInput>>["wrapper"]) {
    const input = wrapper.get<HTMLInputElement>('[data-testid="world-banner-file"]')
    const file = new File(["original"], "photo.jpg", { type: "image/jpeg" })
    Object.defineProperty(input.element, "files", { value: [file], configurable: true })
    await input.trigger("change")
    await flushPromises()
    return file
  }

  it("keeps a picked image, shrunk, and previews it", async () => {
    const shrunk = image()
    prepareWorldBanner.mockResolvedValue(shrunk)
    const { wrapper, updates } = await mountInput()

    const file = await pick(wrapper)

    expect(prepareWorldBanner).toHaveBeenCalledWith(file)
    expect(updates).toEqual([{ kind: "new", blob: shrunk }])
    expect(wrapper.get('[data-testid="world-banner-preview"] img').attributes("src")).toBe(
      "blob:test/preview"
    )
    expect(wrapper.find('[data-testid="world-banner-error"]').exists()).toBe(false)
  })

  it("refuses an image still too large once shrunk", async () => {
    prepareWorldBanner.mockResolvedValue(image(4 * MIB))
    const { wrapper, updates } = await mountInput()

    await pick(wrapper)

    expect(updates).toEqual([])
    expect(wrapper.get('[data-testid="world-banner-error"]').text()).toBe(
      "The banner must be 3 MB at most."
    )
  })

  it("says when the file is not an image the browser can read", async () => {
    prepareWorldBanner.mockRejectedValue(new Error("InvalidStateError"))
    const { wrapper, updates } = await mountInput()

    await pick(wrapper)

    expect(updates).toEqual([])
    expect(wrapper.get('[data-testid="world-banner-error"]').text()).toBe(
      "This file is not an image the browser can read."
    )
  })

  it("removes the banner with a labelled icon button", async () => {
    const { wrapper, updates } = await mountInput({ kind: "stored", path: "1/a.webp" })
    expect(wrapper.find('[data-testid="world-banner"]').exists()).toBe(true)

    const remove = wrapper.get('[data-testid="world-banner-remove"]')
    expect(remove.attributes("aria-label")).toBe("Remove the banner")
    await remove.trigger("click")

    expect(updates).toEqual([{ kind: "none" }])
    expect(wrapper.find('[data-testid="world-banner-remove"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="world-banner-choose"]').text()).toBe("Choose an image")
  })

  it("offers to replace an existing banner", async () => {
    const { wrapper } = await mountInput({ kind: "stored", path: "1/a.webp" })

    expect(wrapper.get('[data-testid="world-banner-choose"]').text()).toBe("Replace the image")
  })
})
