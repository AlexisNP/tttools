import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import {
  CalendarEvent as CalendarEventTile,
  CalendarEventDetailsPopover,
  ModerationCalendarNotices,
  ModerationExploreStatus,
  ModerationNotice
} from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Moderation } from "@@/models/Moderation"
import { useToast } from "~/components/ui/toast"
import WorldPage from "~/pages/my/worlds/[id]/index.vue"
import { calendar, claims, events, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const YEAR = new Date().getFullYear()
const hidden: Moderation = {
  hiddenAt: `${YEAR}-03-02T12:00:00Z`,
  note: "<p>Names a <strong>real person</strong>.</p>",
  reviewRequestedAt: null
}
const world = { id: 7, name: "Test world", gmId: GM_ID, state: "published" as const }

let mounted: { unmount: () => void } | undefined
let requests: unknown[] = []

function answerRequests() {
  registerEndpoint("/api/moderation/request-review", {
    method: "POST",
    handler: async (event) => {
      requests.push(await readBody(event))
      return { id: 1, action: "request_review", createdAt: `${YEAR}-03-05T12:00:00Z` }
    }
  })
}

function load(overrides: Partial<Calendar>, viewer = GM_ID) {
  user.value = claims(viewer)
  const store = useCalendar()
  store.setActiveCalendar(calendar(overrides))
  store.setGuestPreview(false)
  return store
}

beforeEach(() => {
  requests = []
  answerRequests()
})

afterEach(() => {
  useCalendar().closeEventDetails()
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("calendar notices", () => {
  const mount = async () => {
    mounted = await mountSuspended(ModerationCalendarNotices, { attachTo: document.body })
  }

  it("tells the owner why the calendar is hidden, and asks for one review", async () => {
    load({ moderation: { ...hidden, reviewStatus: "approved" } })
    await mount()

    const notice = byTestId("moderation-notice-calendar")
    expect(text(notice)).toContain("This calendar is hidden by moderation")
    expect(text(notice)).toContain("Only you can see it.")
    expect(byTestId("moderation-notice-note")!.querySelector("strong")).not.toBeNull()

    const button = byTestId<HTMLButtonElement>("moderation-notice-request")!
    expect(text(button)).toBe("Request a new review")
    button.click()
    await vi.waitFor(() => expect(text(button)).toBe("Review requested on March 5"))
    expect(button.disabled).toBe(true)
    expect(text(notice)).toContain("A moderator will answer here.")
    expect(requests).toEqual([{ target: "calendar", targetId: 42 }])
  })

  it("shows the world's notice on its calendars", async () => {
    load({ world: { ...world, moderation: hidden } })
    await mount()

    expect(text(byTestId("moderation-notice-world"))).toContain(
      "Only you can see it and everything in it."
    )
    byTestId("moderation-notice-request")!.click()
    await vi.waitFor(() => expect(requests).toEqual([{ target: "world", targetId: 7 }]))
    await vi.waitFor(() =>
      expect(byTestId<HTMLButtonElement>("moderation-notice-request")!.disabled).toBe(true)
    )
  })

  it("says a rejected calendar is not listed, while guests can open it", async () => {
    const moderation: Moderation = { reviewStatus: "rejected", note: "<p>Add events.</p>" }
    const store = load({ moderation, listOnExplore: true })
    await mount()
    const notice = text(byTestId("moderation-notice-calendar"))
    expect(notice).toContain("Not listed on Explore")
    expect(notice).toContain("Its link still works for your players.")

    store.setActiveCalendar(calendar({ moderation, listOnExplore: true, state: "draft" }))
    await vi.waitFor(() => expect(byTestId("moderation-notice-calendar")).toBeNull())

    store.setActiveCalendar(calendar({ moderation, listOnExplore: true }))
    await vi.waitFor(() => expect(byTestId("moderation-notice-calendar")).not.toBeNull())
    store.setActiveCalendar(calendar({ moderation, listOnExplore: false }))
    await vi.waitFor(() => expect(byTestId("moderation-notice-calendar")).toBeNull())
  })

  it("shows nothing to anyone but the owner", async () => {
    load({ moderation: hidden, world: { ...world, moderation: hidden } }, OTHER_USER_ID)
    await mount()

    expect(byTestId("moderation-notice-calendar")).toBeNull()
    expect(byTestId("moderation-notice-world")).toBeNull()
  })
})

describe("notice", () => {
  it("counts the world's calendars", async () => {
    const props = { target: "world" as const, targetId: 7, moderation: hidden }
    const wrapper = await mountSuspended(ModerationNotice, { props: { ...props, calendarNb: 2 } })
    mounted = wrapper
    expect(wrapper.text()).toContain("Only you can see it and its 2 calendars.")
    await wrapper.setProps({ calendarNb: 1 })
    expect(wrapper.text()).toContain("Only you can see it and its calendar.")
    await wrapper.setProps({ calendarNb: 0 })
    expect(wrapper.text()).toContain("Only you can see it.")
  })

  it("explains a refused request", async () => {
    registerEndpoint("/api/moderation/request-review", {
      method: "POST",
      handler: () => {
        throw createError({
          statusCode: 401,
          data: { errors: [{ path: ["targetId"], code: "review_not_needed", message: "" }] }
        })
      }
    })
    const wrapper = await mountSuspended(ModerationNotice, {
      props: { target: "world", targetId: 7, moderation: hidden }
    })
    mounted = wrapper
    await wrapper.get("button").trigger("click")

    await vi.waitFor(() =>
      expect(useToast().toasts.value[0]?.description).toBe(
        "A moderator has already answered. Reload the page to see it."
      )
    )
    expect(wrapper.emitted("requested")).toBeUndefined()
    expect(wrapper.get("button").attributes("disabled")).toBeUndefined()
  })
})

describe("Explore status", () => {
  const status = async (overrides: Partial<Calendar>, viewer = GM_ID) => {
    load({ listOnExplore: true, ...overrides }, viewer)
    mounted?.unmount()
    mounted = await mountSuspended(ModerationExploreStatus, { attachTo: document.body })
    return text(byTestId("options-explore"))
  }

  it("tells the owner of a published calendar where it stands", async () => {
    expect(await status({ moderation: { reviewStatus: "pending" } })).toContain(
      "Waiting for review."
    )
    expect(
      await status({
        moderation: { reviewStatus: "approved", reviewedAt: `${YEAR}-03-02T12:00:00Z` }
      })
    ).toContain("Listed on Explore since March 2.")
  })

  it("tells the owner of a public calendar that it is not listed, whatever its review", async () => {
    for (const reviewStatus of ["pending", "approved", "rejected"] as const) {
      expect(await status({ listOnExplore: false, moderation: { reviewStatus } })).toContain(
        "This calendar is not listed. Edit it to list it."
      )
    }
    const moderation: Moderation = { reviewStatus: "pending" }
    expect(await status({ listOnExplore: false, moderation, state: "draft" })).toBe("")
    expect(await status({ listOnExplore: false, moderation }, OTHER_USER_ID)).toBe("")
  })

  it("is left out of drafts, hidden and rejected calendars, and for visitors", async () => {
    const moderation: Moderation = { reviewStatus: "pending" }
    expect(await status({ moderation, state: "draft" })).toBe("")
    expect(await status({ moderation: { ...hidden, ...moderation } })).toBe("")
    expect(await status({ moderation: { reviewStatus: "rejected" } })).toBe("")
    expect(await status({ moderation }, OTHER_USER_ID)).toBe("")
  })
})

describe("hidden event", () => {
  const [harvest, ...others] = events()
  const moderated = { ...harvest!, moderation: hidden }

  it("is marked on its tile", async () => {
    load({})
    const wrapper = await mountSuspended(CalendarEventTile, { props: { event: moderated } })
    mounted = wrapper
    expect(wrapper.get("button").classes()).toContain("is-moderated")
    expect(wrapper.text()).toContain("Hidden by moderation")

    await wrapper.setProps({ event: harvest })
    expect(wrapper.get("button").classes()).not.toContain("is-moderated")
  })

  it("is left out of the guest preview", () => {
    const store = load({ events: [moderated, ...others] })
    const shown = () => store.allEvents.some((event) => event.id === moderated.id)
    expect(shown()).toBe(true)
    store.setGuestPreview(true)
    expect(shown()).toBe(false)
  })

  const openDetails = async (viewer: string) => {
    const store = load({ events: [moderated, ...others] }, viewer)
    mounted = await mountSuspended(CalendarEventDetailsPopover, { attachTo: document.body })
    const anchor = document.body.appendChild(document.createElement("button"))
    store.openEventDetails(
      store.currentEvents.find((e) => e.id === moderated.id)!,
      anchor
    )
    await vi.waitFor(() => expect(document.querySelector(".event-popover")).not.toBeNull())
  }

  it("carries the note and the request in its details", async () => {
    await openDetails(GM_ID)
    expect(text(byTestId("moderation-notice-event"))).toContain("Names a real person.")

    byTestId("moderation-notice-request")!.click()
    await vi.waitFor(() =>
      expect(text(byTestId("moderation-notice-request"))).toBe("Review requested on March 5")
    )
    expect(requests).toEqual([{ target: "event", targetId: moderated.id }])
  })

  it("keeps the note from anyone else", async () => {
    await openDetails(OTHER_USER_ID)
    expect(byTestId("moderation-notice-event")).toBeNull()
  })
})

describe("world page", () => {
  it("tells the owner the world is hidden, with its number of calendars", async () => {
    user.value = claims(GM_ID)
    registerEndpoint("/api/worlds/query", () => ({ data: { ...world, moderation: hidden } }))
    registerEndpoint("/api/calendars/query", () => ({
      data: [calendar({ id: 1 }), calendar({ id: 2 })]
    }))
    mounted = await mountSuspended(WorldPage, { route: "/my/worlds/7", attachTo: document.body })

    await vi.waitFor(() =>
      expect(text(byTestId("moderation-notice-world"))).toContain(
        "Only you can see it and its 2 calendars."
      )
    )
    byTestId("moderation-notice-request")!.click()
    await vi.waitFor(() =>
      expect(text(byTestId("moderation-notice-request"))).toBe("Review requested on March 5")
    )
  })
})
