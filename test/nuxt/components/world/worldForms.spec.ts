import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getMethod, readBody, readMultipartFormData, type H3Event } from "h3"
import { WorldFormCreate, WorldFormUpdate, WorldInputBanner } from "#components"
import { WORLD_DESCRIPTION_MAX, WORLD_SCENES, type World } from "@@/models/World"
import type { FormBanner } from "~/utils/worldBannerForm"
import { Select } from "~/components/ui/select"
import { useToast } from "~/components/ui/toast"
import { calendar, claims, GM_ID } from "../../fixtures"

// happy-dom cannot decode images (no createImageBitmap): the shrinking is replaced, the rest is real
const { prepareWorldBanner } = vi.hoisted(() => ({ prepareWorldBanner: vi.fn() }))
vi.mock("~/utils/worldBannerForm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/utils/worldBannerForm")>()),
  prepareWorldBanner
}))

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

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
      "Error: The banner must be 3 MB at most."
    )
  })

  it("says when the file is not an image the browser can read", async () => {
    prepareWorldBanner.mockRejectedValue(new Error("InvalidStateError"))
    const { wrapper, updates } = await mountInput()

    await pick(wrapper)

    expect(updates).toEqual([])
    expect(wrapper.get('[data-testid="world-banner-error"]').text()).toBe(
      "Error: This file is not an image the browser can read."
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

describe("world creation form", () => {
  beforeEach(() => {
    user.value = claims(GM_ID)
  })

  async function mountForm() {
    const wrapper = await mountSuspended(WorldFormCreate, { attachTo: document.body })
    await flushPromises()
    await wrapper.get("#new-world-name").setValue("Léïm")
    return wrapper
  }

  it.each([
    [500, "unknown", "Error: The world could not be created. Try again."],
    [
      401,
      "too_many_rows",
      "Error: You have as many worlds as an account can have. Delete one to create another."
    ]
  ])("stays open and says why on a %i %s", async (statusCode, code, text) => {
    const remove = registerEndpoint("/api/worlds/create", {
      method: "POST",
      handler: () => {
        throw createError({ statusCode, data: { errors: [{ path: [], code, message: "" }] } })
      }
    })
    const wrapper = await mountForm()
    expect(wrapper.find('[data-testid="save-error"]').exists()).toBe(false)

    await wrapper.get("form").trigger("submit")

    await vi.waitFor(() => expect(wrapper.get('[data-testid="save-error"]').text()).toBe(text))
    expect(wrapper.emitted("on-close")).toBeUndefined()
    remove()
  })

  it("refuses a description that is too long, until it is shortened", async () => {
    const wrapper = await mountForm()
    const editor = wrapper.getComponent({ name: "InputEditor" })
    const saveButton = () => wrapper.get<HTMLButtonElement>('button[type="submit"]').element
    const error = () => wrapper.find('[data-testid="description-too-long"]')

    editor.vm.$emit("update:modelValue", "a".repeat(WORLD_DESCRIPTION_MAX + 1))
    await flushPromises()
    expect(error().text()).toBe(
      "Error: The description is longer than 5000 characters, formatting included."
    )
    expect(wrapper.get('[role="textbox"]').attributes("aria-describedby")).toBe(
      error().attributes("id")
    )
    expect(saveButton().disabled).toBe(true)

    editor.vm.$emit("update:modelValue", "a".repeat(WORLD_DESCRIPTION_MAX))
    await flushPromises()
    expect(error().exists()).toBe(false)
    expect(saveButton().disabled).toBe(false)
  })
})

describe("world edit form", () => {
  const world = (overrides: Partial<World> = {}): World => ({
    id: 1,
    name: "Léïm",
    description: "<p>A world</p>",
    color: "emerald",
    state: "draft",
    gmId: GM_ID,
    ...overrides
  })

  /** The requests the form sent, in order */
  let requests: { method: string; path: string; body?: unknown }[]
  let failBanner: boolean
  let listed: { id: number; name: string; isMain: boolean }[] | null
  let mainRefusal: { statusCode: number; data?: unknown } | null
  let mounted: { unmount: () => void } | undefined
  /** Endpoints stay registered across tests: each test removes its own, so none answers with an
   * earlier test's state */
  let unregister: (() => void)[] = []

  beforeEach(() => {
    user.value = claims(GM_ID)
    requests = []
    failBanner = false
    listed = []
    mainRefusal = null
    clearNuxtData("world-calendars-1")
    const patch = registerEndpoint("/api/worlds/1", {
      method: "PATCH",
      handler: async (event) => {
        const body = await readBody(event)
        requests.push({ method: "PATCH", path: "/api/worlds/1", body })
        return body
      }
    })
    const banner = async (event: H3Event) => {
      const method = getMethod(event)
      const parts = method === "POST" ? await readMultipartFormData(event) : undefined
      requests.push({
        method,
        path: "/api/worlds/1/banner",
        body: parts?.map((part) => ({ name: part.name, type: part.type, size: part.data.length }))
      })
      if (failBanner) throw createError({ status: 500 })
      return world()
    }
    unregister = [
      patch,
      registerEndpoint("/api/calendars/query", () => {
        if (!listed) throw createError({ status: 500 })
        return { data: listed.map((item) => calendar(item)) }
      }),
      registerEndpoint("/api/worlds/1/main-calendar", {
        method: "PATCH",
        handler: async (event) => {
          const body = await readBody(event)
          requests.push({ method: "PATCH", path: "/api/worlds/1/main-calendar", body })
          if (mainRefusal) throw createError(mainRefusal)
          return world()
        }
      }),
      registerEndpoint("/api/worlds/1/banner", { method: "POST", handler: banner }),
      registerEndpoint("/api/worlds/1/banner", { method: "DELETE", handler: banner })
    ]
  })
  afterEach(() => {
    mounted?.unmount()
    mounted = undefined
    unregister.forEach((remove) => remove())
  })

  async function mountForm(data: World = world()) {
    const wrapper = await mountSuspended(WorldFormUpdate, {
      props: { world: data },
      attachTo: document.body
    })
    mounted = wrapper
    await flushPromises()
    return wrapper
  }

  async function openTab(wrapper: Awaited<ReturnType<typeof mountForm>>, tab: string) {
    await wrapper.get(`[data-testid="world-tab-${tab}"]`).trigger("mousedown", { button: 0 })
    await flushPromises()
  }

  /** Submits, and waits for the save to end: the world and the banner are two requests */
  async function submit(wrapper: Awaited<ReturnType<typeof mountForm>>) {
    await wrapper.get("form").trigger("submit")
    await vi.waitFor(() =>
      expect(
        !!wrapper.emitted("on-saved") || wrapper.find('[data-testid="save-error"]').exists()
      ).toBe(true)
    )
    await flushPromises()
  }

  it("has the name, description and state in General, the colour and banner in Appearance", async () => {
    const wrapper = await mountForm()

    expect(wrapper.get('[data-testid="world-tab-general"]').text()).toBe("General")
    expect(wrapper.find("#new-world-name").exists()).toBe(true)
    expect(wrapper.find("#new-world-color").exists()).toBe(false)
    expect(wrapper.find('[data-testid="world-banner-choose"]').exists()).toBe(false)

    await openTab(wrapper, "appearance")

    expect(wrapper.find("#new-world-name").exists()).toBe(false)
    expect(wrapper.find("#new-world-color").exists()).toBe(true)
    expect(wrapper.get("#new-world-banner").text()).toBe("Choose an image")
  })

  it("refuses a description that is too long", async () => {
    const wrapper = await mountForm(world({ description: "a".repeat(WORLD_DESCRIPTION_MAX + 1) }))

    expect(wrapper.find('[data-testid="description-too-long"]').exists()).toBe(true)
    expect(wrapper.get<HTMLButtonElement>('button[type="submit"]').element.disabled).toBe(true)
    expect(wrapper.get("#new-world-name").attributes("maxlength")).toBe("120")
  })

  it("offers the landscapes in Appearance, and saves the chosen one", async () => {
    const wrapper = await mountForm(world({ scene: "moon" }))
    await openTab(wrapper, "appearance")

    const options = wrapper.findAll('[data-testid^="world-scene-"]')
    expect(options.map((option) => option.attributes("data-testid"))).toEqual(
      WORLD_SCENES.map((scene) => `world-scene-${scene}`)
    )
    const checked = () =>
      wrapper.findAll('[role="radio"][aria-checked="true"]').map((option) => option.element.id)
    expect(checked()).toEqual([wrapper.get('[data-testid="world-scene-moon"]').element.id])

    await wrapper.get('[data-testid="world-scene-tide"]').trigger("click")
    await submit(wrapper)

    expect(requests).toHaveLength(1)
    expect(requests[0]!.body).toMatchObject({ scene: "tide" })
  })

  it("shows the pines for a world without a landscape, and sends none", async () => {
    const wrapper = await mountForm()
    await openTab(wrapper, "appearance")
    expect(wrapper.get('[data-testid="world-scene-pines"]').attributes("aria-checked")).toBe("true")

    await submit(wrapper)
    expect(requests[0]!.body).not.toHaveProperty("scene")
  })

  it("saves the world alone when the banner did not change", async () => {
    const wrapper = await mountForm(world({ bannerPath: "1/a.webp" }))

    await submit(wrapper)

    expect(requests.map((r) => r.method)).toEqual(["PATCH"])
    expect(requests[0]!.body).toMatchObject({ name: "Léïm", color: "emerald" })
    expect(requests[0]!.body).not.toHaveProperty("bannerPath")
    expect(wrapper.emitted("on-saved")).toHaveLength(1)
  })

  it("sends a new banner after the world", async () => {
    prepareWorldBanner.mockResolvedValue(image(2048))
    const wrapper = await mountForm()
    await openTab(wrapper, "appearance")
    const input = wrapper.get<HTMLInputElement>('[data-testid="world-banner-file"]')
    Object.defineProperty(input.element, "files", {
      value: [new File(["x"], "photo.jpg", { type: "image/jpeg" })]
    })
    await input.trigger("change")
    await flushPromises()

    await submit(wrapper)

    expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual([
      "PATCH /api/worlds/1",
      "POST /api/worlds/1/banner"
    ])
    expect(requests[1]!.body).toEqual([{ name: "banner", type: "image/webp", size: 2048 }])
    expect(wrapper.emitted("on-saved")).toHaveLength(1)
  })

  it("removes the stored banner after the world", async () => {
    const wrapper = await mountForm(world({ bannerPath: "1/a.webp" }))
    await openTab(wrapper, "appearance")
    await wrapper.get('[data-testid="world-banner-remove"]').trigger("click")

    await submit(wrapper)

    expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual([
      "PATCH /api/worlds/1",
      "DELETE /api/worlds/1/banner"
    ])
  })

  it("stays open and says so when the banner could not be saved", async () => {
    failBanner = true
    const wrapper = await mountForm(world({ bannerPath: "1/a.webp" }))
    await openTab(wrapper, "appearance")
    await wrapper.get('[data-testid="world-banner-remove"]').trigger("click")

    await submit(wrapper)

    expect(wrapper.get('[data-testid="save-error"]').text()).toBe(
      "Error: The world could not be saved."
    )
    expect(wrapper.emitted("on-saved")).toBeUndefined()
    expect(wrapper.emitted("on-close")).toBeUndefined()
  })

  describe("main calendar", () => {
    const three = () => [
      { id: 1, name: "Lunar", isMain: false },
      { id: 2, name: "Solar", isMain: true },
      { id: 3, name: "Tides", isMain: false }
    ]
    const field = (wrapper: Awaited<ReturnType<typeof mountForm>>) =>
      wrapper.find('[data-testid="world-main-calendar"]')
    const select = (wrapper: Awaited<ReturnType<typeof mountForm>>) =>
      wrapper.findAllComponents(Select)[1]!

    async function mountWithField() {
      const wrapper = await mountForm()
      await vi.waitFor(() => expect(field(wrapper).exists()).toBe(true))
      return wrapper
    }
    async function choose(wrapper: Awaited<ReturnType<typeof mountForm>>, id: number) {
      select(wrapper).vm.$emit("update:modelValue", id)
      await flushPromises()
    }

    it("is not asked for without a choice, nor when the calendars cannot be read", async () => {
      for (const answer of [three().slice(1, 2), null]) {
        listed = answer
        const wrapper = await mountForm()
        await new Promise((resolve) => setTimeout(resolve, 50))

        expect(field(wrapper).exists()).toBe(false)
        await submit(wrapper)
        expect(wrapper.emitted("on-saved")).toHaveLength(1)
        wrapper.unmount()
      }
      expect(requests.map(({ path }) => path)).toEqual(["/api/worlds/1", "/api/worlds/1"])
    })

    it("is selected, and not sent when it did not change", async () => {
      listed = three()
      const wrapper = await mountWithField()

      expect(select(wrapper).props("modelValue")).toBe(2)
      const trigger = field(wrapper)
      expect(wrapper.get(`label[for="${trigger.attributes("id")}"]`).text()).toBe("Main calendar")
      expect(wrapper.get(`#${trigger.attributes("aria-describedby")}`).text()).toBe(
        "The main calendar is the one this world's inhabitants use every day."
      )

      await choose(wrapper, 3)
      await choose(wrapper, 2)
      await submit(wrapper)
      expect(requests.map(({ path }) => path)).toEqual(["/api/worlds/1"])
    })

    it("is sent after the world when another is chosen", async () => {
      listed = three()
      const wrapper = await mountWithField()

      await choose(wrapper, 3)
      await submit(wrapper)

      expect(requests.map(({ path }) => path)).toEqual([
        "/api/worlds/1",
        "/api/worlds/1/main-calendar"
      ])
      expect(requests[1]!.body).toEqual({ calendarId: 3 })
      expect(wrapper.emitted("on-saved")).toHaveLength(1)
    })

    it("keeps the form and the choice when it could not be saved", async () => {
      listed = three()
      mainRefusal = { statusCode: 500 }
      const wrapper = await mountWithField()

      await choose(wrapper, 3)
      await submit(wrapper)

      expect(wrapper.get('[data-testid="save-error"]').text()).toBe(
        "Error: The world could not be saved."
      )
      expect(wrapper.emitted("on-saved")).toBeUndefined()
      expect(select(wrapper).props("modelValue")).toBe(3)
    })

    it("tells a banned account why instead", async () => {
      useToast().toasts.value.splice(0)
      listed = three()
      mainRefusal = {
        statusCode: 403,
        data: { errors: [{ path: [], code: "account_banned", message: "Suspendu" }] }
      }
      const wrapper = await mountWithField()

      await choose(wrapper, 3)
      await wrapper.get("form").trigger("submit")
      await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))

      expect(wrapper.find('[data-testid="save-error"]').exists()).toBe(false)
      expect(wrapper.emitted("on-saved")).toBeUndefined()
    })
  })
})
