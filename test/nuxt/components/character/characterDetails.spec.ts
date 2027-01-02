import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getMethod, readBody, readMultipartFormData } from "h3"
import { CharacterFacts, CharacterFormDetails, CharacterInputDate } from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Category } from "@@/models/Category"
import type { Character } from "@@/models/Characters"
import type { World } from "@@/models/World"
import { Select } from "~/components/ui/select"
import { useToast } from "~/components/ui/toast"
import { useCalendar } from "~/stores/CalendarStore"
import { calendar, GM_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { prepareImage } = vi.hoisted(() => ({ prepareImage: vi.fn() }))
vi.mock("~/utils/browser/imageForm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/utils/browser/imageForm")>()),
  prepareImage
}))

const sailors = { id: 3, name: "sailors", color: "blue" as const, hidden: false }
const smiths = { id: 5, name: "smiths", color: "red" as const, hidden: false }
const traitors = { id: 4, name: "traitors", color: "red" as const, hidden: true }
let categoriesFail = false
let stored: Category[] = [sailors, traitors]
registerEndpoint("/api/worlds/7/character-categories", () => {
  if (categoriesFail) throw createError({ statusCode: 500 })
  return { data: stored }
})

const saves: unknown[] = []
const portraits: string[] = []
let failure: { statusCode: number; data?: object } | null = null
let portraitFails = false
registerEndpoint("/api/characters/7", {
  method: "PATCH",
  handler: async (event) => {
    if (failure) throw createError(failure)
    saves.push(await readBody(event))
    return { id: 7 }
  }
})
registerEndpoint("/api/characters/create", {
  method: "POST",
  handler: async (event) => {
    if (failure) throw createError(failure)
    saves.push(await readBody(event))
    return { id: 7 }
  }
})
for (const method of ["POST", "DELETE"] as const) {
  registerEndpoint("/api/characters/7/portrait", {
    method,
    handler: async (event) => {
      if (portraitFails) throw createError({ statusCode: 500 })
      const parts = method === "POST" ? await readMultipartFormData(event) : []
      portraits.push([getMethod(event), ...(parts ?? []).map(({ name }) => name)].join(" "))
      return { portraitPath: null }
    }
  })
}

const calendars: Calendar[] = [
  calendar({ isMain: true, eras: [] }),
  calendar({ id: 43, name: "Temple year", eras: [] })
]
const birth = { day: 10, month: 1, year: -28 }
const world: World = { id: 7, name: "Léïm", state: "published", gmId: GM_ID }
const character = (overrides: Partial<Character> = {}): Character => ({
  id: 7,
  shortId: "abc",
  name: "Ilse Varn",
  description: "Harbour master",
  hidden: false,
  calendarId: 42,
  worldId: 7,
  world,
  ...overrides
})

beforeEach(() => {
  saves.length = 0
  portraits.length = 0
  failure = null
  portraitFails = false
  categoriesFail = false
  stored = [sailors, traitors]
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test/preview")
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(800)
})
afterEach(() => {
  mounted.splice(0).forEach((form) => form.unmount())
  vi.restoreAllMocks()
  useToast().dismiss()
  document.body.innerHTML = ""
})

const mounted: { unmount: () => void }[] = []

describe("character details form", () => {
  async function mountForm(overrides: Partial<Character> | null = {}, list = calendars) {
    const form = await mountSuspended(CharacterFormDetails, {
      props: { character: overrides ? character(overrides) : undefined, world, calendars: list },
      attachTo: document.body
    })
    mounted.push(form)
    const isSettled = () =>
      categoriesFail
        ? form.find('[data-testid="character-category-error"]').exists()
        : !form.find('[data-testid="character-category-add"][disabled]').exists()
    await vi.waitFor(async () => {
      await flushPromises()
      expect(isSettled()).toBe(true)
    })
    return form
  }
  type Form = Awaited<ReturnType<typeof mountForm>>
  const field = (form: Form, id: string) => form.get(`[data-testid="character-${id}"]`)
  const isDisabled = (form: Form) => field(form, "save").attributes("disabled") !== undefined
  const toasts = () =>
    useToast()
      .toasts.value.filter(({ open }) => open)
      .map(({ title }) => title)
  async function submit(form: Form) {
    await form.trigger("submit")
    await vi.waitFor(async () => {
      await flushPromises()
      expect(form.find(".animate-spin").exists()).toBe(false)
    })
  }

  it("saves every detail in one request, and leaves the portrait alone", async () => {
    const form = await mountForm({ birth, portraitPath: "7/a.webp" })
    await field(form, "name").setValue("  Ilse  ")
    await field(form, "pronouns-field").setValue(" en:she/her, fr:elle ")
    await field(form, "description").setValue("")
    await field(form, "wiki-field").setValue("https://example.com")
    await field(form, "private").trigger("click")
    await field(form, "birth").get('[data-testid="character-date-hide"]').trigger("click")
    await submit(form)

    expect(saves).toEqual([
      {
        name: "Ilse",
        pronouns: "en:she/her, fr:elle",
        description: null,
        categoryIds: [],
        secretCategoryIds: [],
        hidden: true,
        calendarId: 42,
        birth,
        death: null,
        hiddenBirth: true,
        hiddenDeath: false,
        wiki: "https://example.com"
      }
    ])
    expect(portraits).toEqual([])
    expect(form.emitted("saved")).toHaveLength(1)
    expect(toasts()).toEqual(["Ilse was saved."])
  })

  it("keeps the years only when the calendar changes", async () => {
    const form = await mountForm({ birth })
    expect(form.find('[data-testid="character-only-years"]').exists()).toBe(false)

    form.findAllComponents(Select)[0]!.vm.$emit("update:modelValue", "43")
    await flushPromises()

    expect(form.get('[data-testid="character-only-years"]').text()).toMatch(/^Only the years/)
    expect(useCalendar().activeCalendar?.id).toBe(43)
    await submit(form)
    expect(saves[0]).toMatchObject({
      calendarId: 43,
      birth: { day: 1, month: -1, year: -28 },
      death: null
    })
  })

  const chosen = (form: Form) =>
    form.findAll('[data-testid="character-category-chosen"]').map((one) => one.text())
  const option = (name: string) =>
    allByTestId("character-category-option").find((one) => text(one).startsWith(name))!
  const tick = async (name: string) => {
    option(name).querySelector("button")!.click()
    await flushPromises()
  }
  const openCategories = async (form: Form) => {
    await field(form, "category-add").trigger("click")
    await vi.waitFor(() => expect(byTestId("character-category-options")).not.toBeNull())
  }

  it("saves the categories ticked, and those removed", async () => {
    const form = await mountForm()
    expect(chosen(form)).toEqual([])
    await openCategories(form)
    expect(byTestId("character-category-search")).toBeNull()
    await tick("Traitors")
    await tick("Sailors")
    expect(chosen(form)).toEqual(["Sailors", "Traitors"])
    expect(form.find('[data-testid="character-category-chosen"] .element-blue').exists()).toBe(true)
    await tick("Traitors")
    expect(chosen(form)).toEqual(["Sailors"])
    await tick("Traitors")
    await submit(form)
    expect(saves[0]).toMatchObject({ categoryIds: [3, 4] })
  })

  it("removes a category from its own button, then goes to the next one", async () => {
    const form = await mountForm({ categories: [sailors, traitors] })
    const buttons = () => form.findAll('[data-testid="character-category-remove"]')
    expect(buttons().map((one) => one.attributes("aria-label"))).toEqual([
      "Remove Sailors",
      "Remove Traitors"
    ])
    await buttons()[0]!.trigger("click")
    await flushPromises()
    expect(chosen(form)).toEqual(["Traitors"])
    expect(document.activeElement).toBe(buttons()[0]!.element)
    await buttons()[0]!.trigger("click")
    await flushPromises()
    expect(document.activeElement).toBe(field(form, "category-add").element)
    await submit(form)
    expect(saves[0]).toMatchObject({ categoryIds: [] })
  })

  const eyes = (form: Form) => form.findAll('[data-testid="character-category-secret"]')
  const eyeLabels = (form: Form) => eyes(form).map((one) => one.attributes("aria-label"))

  it("hides a category for this character, and shows it again", async () => {
    stored = [sailors, smiths]
    const form = await mountForm({ categories: [sailors, { ...smiths, secret: true }] })
    expect(eyeLabels(form)).toEqual(["Hide Sailors from visitors", "Show Smiths to visitors"])

    const [first, second] = eyes(form)
    ;(first!.element as HTMLElement).focus()
    await first!.trigger("click")
    expect(document.activeElement).toBe(eyes(form)[0]!.element)
    await second!.trigger("click")
    expect(eyeLabels(form)).toEqual(["Show Sailors to visitors", "Hide Smiths from visitors"])
    await submit(form)
    expect(saves[0]).toMatchObject({ categoryIds: [3, 5], secretCategoryIds: [3] })
  })

  it("shows a category added again after it was hidden and removed", async () => {
    stored = [sailors, smiths]
    const form = await mountForm({ categories: [{ ...sailors, secret: true }] })
    await field(form, "category-remove").trigger("click")
    await openCategories(form)
    await tick("Sailors")
    expect(eyeLabels(form)).toEqual(["Hide Sailors from visitors"])
    await submit(form)
    expect(saves[0]).toMatchObject({ categoryIds: [3], secretCategoryIds: [] })
  })

  it("hides a private category on this character, who is then shown without it", async () => {
    const form = await mountForm({ categories: [sailors, traitors] })
    const note = () => form.find('[data-testid="character-category-private"]')
    expect(note().exists()).toBe(true)
    expect(eyeLabels(form)).toEqual(["Hide Sailors from visitors", "Hide Traitors from visitors"])

    await eyes(form)[1]!.trigger("click")
    expect(note().exists()).toBe(false)
    expect(form.text()).toContain("Anyone with the link can see this character")
    await submit(form)
    expect(saves[0]).toMatchObject({
      hidden: false,
      categoryIds: [3, 4],
      secretCategoryIds: [4]
    })

    await eyes(form)[1]!.trigger("click")
    expect(note().exists()).toBe(true)
  })

  it("forgets a hidden category deleted meanwhile", async () => {
    const form = await mountForm({ categories: [{ id: 99, name: "gone", secret: true }, sailors] })
    await submit(form)
    expect(saves[0]).toMatchObject({ categoryIds: [3], secretCategoryIds: [] })
  })

  it("forgets a category deleted meanwhile", async () => {
    const form = await mountForm({ categories: [{ id: 99, name: "gone" }, sailors] })
    expect(chosen(form)).toEqual(["Sailors"])
    await submit(form)
    expect(saves[0]).toMatchObject({ categoryIds: [3] })
  })

  it("stops at 10 categories, with a search in a long list", async () => {
    stored = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, name: `group ${index}` }))
    const form = await mountForm({ categories: stored.slice(0, 9) })
    await openCategories(form)
    expect(text(byTestId("character-category-full"))).toBe("")

    const search = byTestId<HTMLInputElement>("character-category-search")!
    search.value = "GROUP 11"
    search.dispatchEvent(new Event("input"))
    await flushPromises()
    expect(allByTestId("character-category-option").map(text)).toEqual(["Group 11"])
    await tick("Group 11")
    expect(text(byTestId("character-category-full"))).toBe("A character has at most 10 categories.")

    search.value = ""
    search.dispatchEvent(new Event("input"))
    await flushPromises()
    const isOff = (name: string) => option(name).querySelector("button")!.disabled
    expect([isOff("Group 10"), isOff("Group 0")]).toEqual([true, false])
    await tick("Group 0")
    expect(isOff("Group 10")).toBe(false)
  })

  it("offers nothing to add in a world without categories", async () => {
    stored = []
    const form = await mountForm()
    expect(form.find('[data-testid="character-category-add"]').exists()).toBe(false)
    expect(form.text()).toContain("Categories are created and edited on the Characters page.")
  })

  it("says a private category makes the character private", async () => {
    const form = await mountForm({ categories: [sailors] })
    expect(form.find('[data-testid="character-category-private"]').exists()).toBe(false)
    expect(form.text()).toContain("Anyone with the link can see this character")

    await openCategories(form)
    expect(option("Traitors").querySelector('[aria-label="Private category"]')).not.toBeNull()
    await tick("Traitors")
    expect(field(form, "category-private").text()).toBe(
      "Traitors is private, so only you will see this character. Close its eye to show the character without it."
    )
    expect(form.text()).not.toContain("Anyone with the link")
    expect(form.text()).toContain("Private, because one of its categories is private")
  })

  it("names every private category, and none once the character is private anyway", async () => {
    stored = [traitors, { ...smiths, hidden: true }]
    const form = await mountForm({ categories: stored })
    expect(field(form, "category-private").text()).toBe(
      "Traitors and Smiths are private, so only you will see this character. Close the eye on each one to show the character without them."
    )

    await field(form, "private").trigger("click")
    expect(form.find('[data-testid="character-category-private"]').exists()).toBe(false)
    expect(form.text()).toContain("Only you can see this character.")
  })

  it("leaves the categories alone when they cannot be loaded", async () => {
    categoriesFail = true
    const form = await mountForm({ categories: [{ ...sailors, secret: true }] })
    expect(field(form, "category-add").attributes("disabled")).toBeDefined()
    expect(eyes(form)).toHaveLength(0)
    expect(field(form, "category-is-secret").attributes("aria-label")).toBe("Hidden from visitors")
    expect(chosen(form)).toEqual(["Sailors"])
    expect(form.find('[data-testid="character-category-remove"]').exists()).toBe(false)
    expect(field(form, "category-error").text()).toBe("Error: The categories could not be loaded.")
    await submit(form)
    expect(saves).toHaveLength(1)
    expect(saves[0]).not.toHaveProperty("categoryIds")
    expect(saves[0]).not.toHaveProperty("secretCategoryIds")
  })

  it("asks for years in a world without a calendar", async () => {
    const form = await mountForm({ calendarId: null }, [])
    expect(form.find('[data-testid="character-calendar-select"]').exists()).toBe(false)
    expect(form.find('[data-testid="character-date-year-only"]').exists()).toBe(false)
    await field(form, "birth").get('[data-testid="character-date-year"]').setValue("1418")
    await submit(form)
    expect(saves[0]).toMatchObject({
      calendarId: null,
      birth: { day: 1, month: -1, year: 1418 }
    })
  })

  it("does not save what is not valid, and says why", async () => {
    const form = await mountForm({ birth, death: { ...birth, year: -29 } })
    expect(field(form, "death-first").text()).toBe("Error: The death is before the birth.")
    expect(isDisabled(form)).toBe(true)

    const other = await mountForm()
    expect(isDisabled(other)).toBe(false)
    await field(other, "wiki-field").setValue("example.com")
    expect(field(other, "wiki-error").text()).toMatch(/must start with http/)
    expect(isDisabled(other)).toBe(true)
    await field(other, "wiki-field").setValue("")
    await field(other, "name").setValue(" ")
    expect(isDisabled(other)).toBe(true)
    await submit(other)
    expect(saves).toEqual([])
  })

  async function pick(form: Form) {
    const input = form.get<HTMLInputElement>('[data-testid="character-portrait-file"]')
    const file = new File(["original"], "photo.jpg", { type: "image/jpeg" })
    Object.defineProperty(input.element, "files", { value: [file], configurable: true })
    await input.trigger("change")
    await flushPromises()
    return file
  }

  it("shrinks a new portrait to 800px, shows it, and sends it after the details", async () => {
    prepareImage.mockResolvedValue(new Blob(["small"], { type: "image/webp" }))
    const form = await mountForm()
    expect(field(form, "portrait-choose").attributes("aria-label")).toBe("Add a portrait")
    const file = await pick(form)

    expect(prepareImage).toHaveBeenCalledWith(file, 800)
    expect(form.get("img").attributes("src")).toBe("blob:test/preview")
    await submit(form)
    expect(saves).toHaveLength(1)
    expect(portraits).toEqual(["POST portrait"])
  })

  it("removes the portrait", async () => {
    const form = await mountForm({ portraitPath: "7/a.webp" })
    await field(form, "portrait-remove").trigger("click")
    await submit(form)
    expect(portraits).toEqual(["DELETE"])
  })

  it("refuses a file that is not a small image", async () => {
    const form = await mountForm()
    prepareImage.mockResolvedValue(
      new Blob([new Uint8Array(1024 * 1024 + 1)], { type: "image/webp" })
    )
    await pick(form)
    expect(field(form, "portrait-error").text()).toBe("Error: The portrait must be 1 MB at most.")
    prepareImage.mockRejectedValue(new Error("InvalidStateError"))
    await pick(form)
    expect(field(form, "portrait-error").text()).toMatch(/not an image/)
    expect(form.find("img").exists()).toBe(false)
  })

  it("keeps the details when only the portrait fails, and says so", async () => {
    portraitFails = true
    const form = await mountForm({ portraitPath: "7/a.webp" })
    await field(form, "portrait-remove").trigger("click")
    await submit(form)
    expect(saves).toHaveLength(1)
    expect(form.emitted("saved")).toHaveLength(1)
    expect(toasts()).toEqual(["The character was saved, but not its portrait. Try again."])
  })

  it("creates a private character in the main calendar, then sends its portrait", async () => {
    prepareImage.mockResolvedValue(new Blob(["small"], { type: "image/webp" }))
    const form = await mountForm(null, calendars.toReversed())
    expect(form.text()).toContain("You can write their sections once the character is created.")
    expect(field(form, "save").text()).toBe("Create the character")
    expect(isDisabled(form)).toBe(true)

    await field(form, "name").setValue("Tobin")
    await pick(form)
    await submit(form)
    expect(saves).toEqual([
      {
        worldId: 7,
        name: "Tobin",
        pronouns: null,
        description: null,
        categoryIds: [],
        secretCategoryIds: [],
        hidden: true,
        calendarId: 42,
        birth: null,
        death: null,
        hiddenBirth: false,
        hiddenDeath: false,
        wiki: null
      }
    ])
    expect(portraits).toEqual(["POST portrait"])
    expect(form.emitted("saved")).toEqual([[7]])
    expect(toasts()).toEqual(["Tobin was created."])
  })

  it("stays open when the save fails, and tells a banned account why", async () => {
    failure = { statusCode: 500 }
    const form = await mountForm()
    await submit(form)
    expect(field(form, "save-error").text()).toBe(
      "Error: The character could not be saved. Try again."
    )

    failure = { statusCode: 403, data: { errors: [{ path: [], code: "account_banned" }] } }
    await submit(form)
    expect(form.find('[data-testid="character-save-error"]').exists()).toBe(false)
    expect(toasts()).toHaveLength(1)
    expect(form.emitted("saved")).toBeUndefined()
  })
})

describe("character date input", () => {
  it("goes from a full date to its year and back to a day of that year", async () => {
    useCalendar().setActiveCalendar(calendars[0]!)
    const value = reactive({
      date: { ...birth } as Character["birth"],
      yearOnly: false,
      hidden: false
    })
    const wrapper = await mountSuspended(CharacterInputDate, {
      props: { modelValue: value as never, label: "Date of birth", hasCalendar: true }
    })
    const yearOnly = wrapper.get('[data-testid="character-date-year-only"]')
    await yearOnly.trigger("click")
    expect(value).toMatchObject({ date: { day: 1, month: -1, year: -28 }, yearOnly: true })
    const year = wrapper.get<HTMLInputElement>('[data-testid="character-date-year"]')
    expect(year.element.value).toBe("-28")
    await year.setValue("12")
    await yearOnly.trigger("click")
    expect(value).toMatchObject({ date: { day: 1, month: 0, year: 12 }, yearOnly: false })
  })
})

describe("character facts", () => {
  const mountFacts = (overrides: Partial<Character>, readOnly = false) =>
    mountSuspended(CharacterFacts, { props: { character: character(overrides), readOnly } })
  const fact = (wrapper: Awaited<ReturnType<typeof mountFacts>>, key: string) => {
    const found = wrapper.find(`[data-testid="character-${key}"]`)
    return found.exists() ? found.findAll("dd").map((dd) => dd.text()) : null
  }

  beforeEach(() => useCalendar().setActiveCalendar(calendars[0]!))

  it("writes the dates in the calendar, and the age today", async () => {
    const facts = await mountFacts({ birth })
    expect(fact(facts, "born")).toEqual(["10 Secundo -28"])
    expect(fact(facts, "died")).toBeNull()
    expect(fact(facts, "age")).toEqual(["33 years"])
    expect(facts.get('[data-testid="character-calendar"] a').attributes("href")).toBe(
      "/my/calendars/42"
    )
  })

  it("gives the pronouns in the reader's language", async () => {
    const pronouns = async (text?: string) => fact(await mountFacts({ pronouns: text }), "pronouns")
    expect(await pronouns("en:she/her, fr:elle")).toEqual(["she/her"])
    expect(await pronouns("elle")).toEqual(["elle"])
    expect(await pronouns(", en:")).toBeNull()
    expect(await pronouns()).toBeNull()

    const { setLocale } = useNuxtApp().$i18n
    await setLocale("fr")
    expect(await pronouns("en:she/her, fr:elle")).toEqual(["elle"])
    await setLocale("en")
  })

  it("marks a hidden date and gives the age at death", async () => {
    const facts = await mountFacts({
      birth,
      death: { day: 9, month: 1, year: 5 },
      hiddenDeath: true
    })
    expect(fact(facts, "died")).toEqual(["9 Secundo 5", "Hidden from visitors"])
    expect(fact(facts, "age")).toEqual(["32 at death"])
  })

  it("shows plain years when the calendar is not the one shown, and no age", async () => {
    const facts = await mountFacts({ birth, calendarId: null })
    expect(fact(facts, "born")).toEqual(["-28"])
    expect(fact(facts, "age")).toBeNull()
    expect(facts.find('[data-testid="character-calendar"]').exists()).toBe(false)
  })

  it("links to the wiki, and only to a web address", async () => {
    const link = (await mountFacts({ wiki: "https://example.com" })).get(
      '[data-testid="character-wiki"]'
    )
    expect(link.attributes()).toMatchObject({ href: "https://example.com", target: "_blank" })
    const unsafe = await mountFacts({ wiki: "javascript:alert(1)" })
    expect(unsafe.find('[data-testid="character-wiki"]').exists()).toBe(false)
  })
})
