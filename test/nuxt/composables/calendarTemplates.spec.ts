import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { readBody } from "h3"
import { defineComponent, h } from "vue"
import type { CalendarTemplate, TemplateContext } from "#shared/utils/calendar/templates"
import { gregorian } from "#shared/utils/calendar/templates/gregorian"

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
mockNuxtImport("navigateTo", () => navigate)

/** The composable, set up in a component as pages use it */
async function setup() {
  let api!: ReturnType<typeof useCalendarTemplates>
  await mountSuspended(
    defineComponent({
      setup() {
        api = useCalendarTemplates()
        return () => h("div")
      }
    })
  )
  return api
}

/** A template that records what it was built with */
function recordingTemplate(contexts: TemplateContext[] = []): CalendarTemplate {
  return {
    id: "recording",
    name: { en: "Recording", fr: "Enregistreur" },
    setting: { en: "Tests", fr: "Tests" },
    keywords: [],
    build: (context) => {
      contexts.push(context)
      return gregorian.build(context)
    }
  }
}

/** Answers creations with `answer`, and keeps the bodies received */
function createEndpoint(answer: () => unknown | Promise<unknown>) {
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

beforeEach(() => navigate.mockReset())
afterEach(() => useNuxtApp().$i18n.setLocale("en"))

describe("useCalendarTemplates", () => {
  it("creates the template's calendar in the world, then opens it", async () => {
    const bodies = createEndpoint(() => ({ data: { id: 77 } }))
    const contexts: TemplateContext[] = []
    const { createFromTemplate } = await setup()

    await createFromTemplate(recordingTemplate(contexts), 12)

    expect(bodies).toHaveLength(1)
    expect(bodies[0]).toMatchObject({
      name: "Gregorian calendar",
      worldId: 12,
      state: "draft",
      months: expect.arrayContaining([expect.objectContaining({ name: "January", days: 31 })])
    })
    expect(contexts[0]!.random).toBe(Math.random)
    expect(Math.abs(contexts[0]!.now.getTime() - Date.now())).toBeLessThan(60_000)
    expect(navigate).toHaveBeenCalledWith("/my/calendars/77")
  })

  it("writes the calendar in the user's language", async () => {
    const bodies = createEndpoint(() => ({ data: { id: 78 } }))
    await useNuxtApp().$i18n.setLocale("fr")
    const { createFromTemplate, templateLocale } = await setup()

    expect(templateLocale.value).toBe("fr")
    await createFromTemplate(gregorian, 12)

    expect(bodies[0]).toMatchObject({ name: "Calendrier grégorien" })
  })

  it("creates one calendar at a time, and tells which", async () => {
    let answer!: () => void
    const bodies = createEndpoint(
      () => new Promise((resolve) => (answer = () => resolve({ data: { id: 79 } })))
    )
    const { createFromTemplate, creatingTemplate } = await setup()

    const first = createFromTemplate(recordingTemplate(), 12)
    expect(creatingTemplate.value).toBe("recording")
    // A second click while the first calendar is on its way does nothing
    await createFromTemplate(gregorian, 12)
    await vi.waitFor(() => expect(bodies).toHaveLength(1))

    answer()
    await first
    expect(creatingTemplate.value).toBeNull()
    expect(navigate).toHaveBeenCalledTimes(1)
  })

  it("rejects, and stays, when the API refuses the calendar", async () => {
    createEndpoint(() => {
      throw createError({ status: 500 })
    })
    const { createFromTemplate, creatingTemplate } = await setup()

    await expect(createFromTemplate(gregorian, 12)).rejects.toThrow()

    expect(creatingTemplate.value).toBeNull()
    expect(navigate).not.toHaveBeenCalled()
  })

  it("rejects when the new calendar comes back without an id", async () => {
    createEndpoint(() => ({ data: null, error: { message: "denied" } }))
    const { createFromTemplate } = await setup()

    await expect(createFromTemplate(gregorian, 12)).rejects.toThrow(/without an id/)
    expect(navigate).not.toHaveBeenCalled()
  })
})
