import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import { defineComponent, h } from "vue"
import { useToast } from "@/components/ui/toast/use-toast"
import { calendar } from "../fixtures"

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
mockNuxtImport("navigateTo", () => navigate)

/** The composable, set up in a component as pages use it */
async function setup() {
  let api!: ReturnType<typeof useCalendarImport>
  await mountSuspended(
    defineComponent({
      setup() {
        api = useCalendarImport()
        return () => h("div")
      }
    })
  )
  return api
}

/** Answers creations with `answer`, and keeps the bodies received */
function createEndpoint(answer: () => unknown) {
  const bodies: Record<string, unknown>[] = []
  registerEndpoint("/api/calendars/create", {
    method: "POST",
    handler: async (event) => {
      bodies.push(await readBody(event))
      return answer()
    }
  })
  return bodies
}

/** A calendar file's content, as exports make them */
const exported = () =>
  JSON.parse(JSON.stringify(toCalendarExport(calendar(), { withPrivate: true })))

/** `content` as a file the user picked */
const asFile = (content: unknown) =>
  new File([JSON.stringify(content)], "test-calendar.json", { type: "application/json" })

/** The import's toast, the latest one */
const lastToast = () => useToast().toasts.value[0]!
/** Toasts shown, without those of earlier tests, closed but not yet removed */
const openToasts = () => useToast().toasts.value.filter(({ open }) => open)

beforeEach(() => navigate.mockReset())
afterEach(() => useToast().dismiss())

describe("withSafeDescriptions", () => {
  it("drops from descriptions what the event editor cannot hold", async () => {
    const file = await withSafeDescriptions({
      format: "leim-tools/calendar",
      calendar: {
        name: "Léïm",
        events: [
          { title: "Kept", description: "<p>The <strong>harvest</strong> feast.</p>" },
          { title: "Image", description: '<p>Hi</p><img src="x" onerror="alert(1)">' },
          { title: "Script", description: "<script>alert(1)</script><p>Hi</p>" },
          { title: "Handler", description: '<p onclick="alert(1)">Hi</p>' },
          { title: "Link", description: '<p><a href="javascript:alert(1)">Hi</a></p>' },
          { title: "Text", description: "Plain text" },
          { title: "None" },
          { title: "Empty", description: "" }
        ]
      }
    })

    const descriptions = (
      file as { calendar: { events: { description?: string }[] } }
    ).calendar.events.map(({ description }) => description)
    expect(descriptions).toEqual([
      "<p>The <strong>harvest</strong> feast.</p>",
      "<p>Hi</p>",
      "<p>Hi</p>",
      "<p>Hi</p>",
      "<p>Hi</p>",
      "<p>Plain text</p>",
      undefined,
      ""
    ])
    expect(file).toMatchObject({ format: "leim-tools/calendar", calendar: { name: "Léïm" } })
  })

  it("keeps the links to characters, and nothing else on them", async () => {
    const link = '<span data-character="abcdefghijk">Ilse &amp; co</span>'
    const file = await withSafeDescriptions({
      calendar: {
        events: [
          { description: `<p>With ${link}.</p>` },
          { description: '<p><span data-character="abcdefghijk" onclick="x()">Ilse</span></p>' },
          { description: '<p><span data-character="&quot;&gt;">Ilse</span></p>' },
          { description: "<p>Hi</p><script>alert(1)</script>" }
        ]
      }
    })
    expect(file).toEqual({
      calendar: {
        events: [
          { description: `<p>With ${link}.</p>` },
          { description: '<p><span data-character="abcdefghijk">Ilse</span></p>' },
          { description: "<p>Ilse</p>" },
          { description: "<p>Hi</p>" }
        ]
      }
    })
  })

  it("leaves a file without events as it is", async () => {
    expect(await withSafeDescriptions(null)).toBeNull()
    expect(await withSafeDescriptions({ calendar: { events: "none" } })).toEqual({
      calendar: { events: "none" }
    })
  })
})

describe("useCalendarImport", () => {
  it("creates the file's calendar as a draft in the world, then opens it a moment later", async () => {
    const bodies = createEndpoint(() => ({ data: { id: 77 } }))
    const { importCalendar, importing } = await setup()

    const content = exported()
    content.calendar.state = "published"
    content.calendar.events[0].description = '<p>Hi</p><img src="x" onerror="alert(1)">'

    const started = Date.now()
    const done = importCalendar(asFile(content), 5)
    expect(importing.value).toBe(true)
    expect(lastToast().title).toBe("Reading the file…")

    await vi.waitFor(() => expect(lastToast().title).toBe("Calendar imported"))
    expect(lastToast()).toMatchObject({
      description: '"Test calendar" is ready. Opening it…',
      variant: "success"
    })
    expect(navigate).not.toHaveBeenCalled()
    expect(importing.value).toBe(true)

    expect(await done).toBe(true)
    expect(Date.now() - started).toBeGreaterThanOrEqual(IMPORT_OPEN_DELAY - 50)
    expect(navigate).toHaveBeenCalledWith("/my/calendars/77")
    expect(importing.value).toBe(false)
    expect(bodies).toHaveLength(1)
    expect(bodies[0]).toMatchObject({ name: "Test calendar", worldId: 5, state: "draft" })
    expect((bodies[0]!.events as { description?: string }[])[0]!.description).toBe("<p>Hi</p>")
    expect(bodies[0]!.events).toHaveLength(5)
  })

  it("shows its progress in one toast, with the number of events", async () => {
    const answer = Promise.withResolvers()
    createEndpoint(() => answer.promise)
    const { importCalendar } = await setup()

    const done = importCalendar(asFile(exported()), 5)

    await vi.waitFor(() =>
      expect(lastToast().title).toBe("Creating the calendar and its 5 events…")
    )
    expect(lastToast().duration).toBe(Number.POSITIVE_INFINITY)
    expect(openToasts()).toHaveLength(1)
    answer.resolve({ data: { id: 77 } })
    await done
    expect(openToasts()).toHaveLength(1)
  })

  it("says why a file is not a calendar file, creating nothing", async () => {
    const bodies = createEndpoint(() => ({ data: { id: 77 } }))
    const { importCalendar, importing } = await setup()

    expect(await importCalendar(new File(["{ oops"], "notes.json"), 5)).toBe(false)

    expect(lastToast()).toMatchObject({
      title: "The calendar could not be imported",
      description: "This file is not a calendar exported from this app.",
      variant: "destructive"
    })
    expect(importing.value).toBe(false)
    expect(bodies).toEqual([])
    expect(navigate).not.toHaveBeenCalled()
  })

  it("names what is wrong in the file's calendar, in the user's language", async () => {
    createEndpoint(() => ({ data: { id: 77 } }))
    const { importCalendar } = await setup()
    await useNuxtApp().$i18n.setLocale("fr")

    const content = exported()
    content.calendar.events[1].title = "x".repeat(200)
    content.calendar.months[0].days = 3

    try {
      await importCalendar(asFile(content), 5)

      expect(lastToast().description).toBe(
        "Le calendrier de ce fichier pose problème : le mois 1. Et 1 autre problème."
      )
    } finally {
      await useNuxtApp().$i18n.setLocale("en")
    }
  })

  it("names the event whose dates the API refuses", async () => {
    createEndpoint(() => {
      throw createError({
        statusCode: 401,
        data: { errors: [{ path: ["events", 2, "startDate"], code: "day_out_of_month" }] }
      })
    })
    const { importCalendar } = await setup()

    expect(await importCalendar(asFile(exported()), 5)).toBe(false)

    // The third event of the file: the fixture's events, in their order
    expect(lastToast().description).toBe(
      'The calendar in this file has a problem: event 3 "Founding".'
    )
  })

  it("says so when the world has no room for another calendar", async () => {
    createEndpoint(() => {
      throw createError({
        statusCode: 401,
        data: { errors: [{ path: [], code: "too_many_rows", message: "Trop" }] }
      })
    })
    const { importCalendar } = await setup()

    expect(await importCalendar(asFile(exported()), 5)).toBe(false)
    expect(lastToast().description).toBe(
      "This world has as many calendars as it can hold. Delete one to create another."
    )
  })

  it("says something went wrong when the API fails otherwise", async () => {
    createEndpoint(() => {
      throw createError({ statusCode: 500 })
    })
    const { importCalendar } = await setup()

    expect(await importCalendar(asFile(exported()), 5)).toBe(false)
    expect(lastToast().description).toBe("Something went wrong. Try again.")
  })

  it("tells a banned account why, in place of its own toast", async () => {
    createEndpoint(() => {
      throw createError({
        statusCode: 403,
        data: { errors: [{ path: [], code: "account_banned", message: "Refusé" }] }
      })
    })
    const { importCalendar } = await setup()

    expect(await importCalendar(asFile(exported()), 5)).toBe(false)
    expect(openToasts().map(({ title }) => title)).toEqual(["Not saved"])
  })

  it("replaces the toast of a refused file with the next import's", async () => {
    createEndpoint(() => ({ data: { id: 77 } }))
    const { importCalendar } = await setup()

    await importCalendar(new File(["{ oops"], "notes.json"), 5)
    const done = importCalendar(asFile(exported()), 5)

    expect(openToasts().map(({ title }) => title)).toEqual(["Reading the file…"])
    await done
  })

  it("imports one file at a time", async () => {
    const bodies = createEndpoint(() => ({ data: { id: 77 } }))
    const { importCalendar } = await setup()

    const results = await Promise.all([
      importCalendar(asFile(exported()), 5),
      importCalendar(asFile(exported()), 5)
    ])

    expect(results).toEqual([true, false])
    expect(bodies).toHaveLength(1)
  })
})
