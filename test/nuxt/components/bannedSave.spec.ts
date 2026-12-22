import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, type HTTPMethod } from "h3"
import {
  AccountPublicName,
  CalendarFormCreate,
  CalendarFormCreateEvent,
  CalendarFormUpdate,
  CalendarFormUpdateEvent,
  CalendarStateMonthlyDayTile,
  ModerationNotice,
  WorldFormCreate,
  WorldFormUpdate
} from "#components"
import { useToast } from "~/components/ui/toast"
import { calendar, claims, OTHER_USER_ID } from "../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const TOAST = {
  title: "Not saved",
  description: "Your account is banned. See your account settings.",
  variant: "destructive"
}

let refused = vi.fn<() => void>()

function refuse(path: string, method: HTTPMethod = "POST", code = "account_banned") {
  registerEndpoint(path, {
    method,
    handler: () => {
      refused()
      throw createError({
        statusCode: 403,
        data: { errors: [{ path: [], code, message: "Refusé" }] }
      })
    }
  })
}

async function expectOneToast() {
  await vi.waitFor(() => expect(refused).toHaveBeenCalledOnce())
  await vi.waitFor(() => expect(useToast().toasts.value.length).toBeGreaterThan(0))
  await flushPromises()
  expect(useToast().toasts.value).toHaveLength(1)
  expect(useToast().toasts.value[0]).toMatchObject(TOAST)
}

beforeEach(() => {
  refused = vi.fn()
  user.value = claims(OTHER_USER_ID)
  useToast().toasts.value.splice(0)
  const store = useCalendar()
  store.setActiveCalendar(calendar())
  store.resetSkeleton()
})

afterEach(() => {
  document.body.innerHTML = ""
  user.value = null
})

describe("a save refused because the account is banned", () => {
  it("is not confused with another refusal", async () => {
    refuse("/api/worlds/create", "POST", "something_else")
    const wrapper = await mountSuspended(WorldFormCreate, { attachTo: document.body })
    await wrapper.find("input").setValue("The Salt Roads")
    await wrapper.find("form").trigger("submit")
    await vi.waitFor(() => expect(refused).toHaveBeenCalledOnce())
    await flushPromises()
    expect(useToast().toasts.value).toHaveLength(0)
  })

  it("leaves the new world form open and ready", async () => {
    refuse("/api/worlds/create")
    const wrapper = await mountSuspended(WorldFormCreate, { attachTo: document.body })
    await wrapper.find("input").setValue("The Salt Roads")
    await wrapper.find("form").trigger("submit")

    await expectOneToast()
    expect(wrapper.find<HTMLInputElement>("input").element.value).toBe("The Salt Roads")
    expect(wrapper.emitted("on-close")).toBeUndefined()
  })

  it("shows no other error in the world form", async () => {
    refuse("/api/worlds/7", "PATCH")
    const wrapper = await mountSuspended(WorldFormUpdate, {
      props: { world: { id: 7, name: "Ironhold", state: "published" } },
      attachTo: document.body
    })
    await wrapper.find("form").trigger("submit")

    await expectOneToast()
    expect(wrapper.find('[data-testid="save-error"]').exists()).toBe(false)
  })

  it("shows no other error in the calendar forms", async () => {
    refuse("/api/calendars/create")
    const creation = await mountSuspended(CalendarFormCreate, {
      props: { worldId: 7 },
      attachTo: document.body
    })
    await creation.find("form").trigger("submit")
    await expectOneToast()
    creation.unmount()

    refused.mockClear()
    useToast().toasts.value.splice(0)
    refuse("/api/calendars/1", "PATCH")
    registerEndpoint("/api/calendars/query", () => ({ data: calendar() }))
    const edition = await mountSuspended(CalendarFormUpdate, {
      props: { calendar: { ...calendar(), id: 1 }, world: { id: 7, name: "World" } },
      attachTo: document.body
    })
    await flushPromises()
    await edition.find("form").trigger("submit")
    await expectOneToast()
    expect(edition.find('[data-testid="save-error"]').exists()).toBe(false)
  })

  it("shows no other error in the new event form", async () => {
    refuse("/api/calendars/events/create")
    const wrapper = await mountSuspended(CalendarFormCreateEvent, { attachTo: document.body })
    await wrapper.find("#new-event-title").setValue("Festival")
    await wrapper.find("form").trigger("submit")

    await expectOneToast()
    expect(wrapper.text()).not.toContain("403")
  })

  it("adds no toast in the event form, which can be sent again", async () => {
    refuse("/api/calendars/events/3", "PATCH")
    const store = useCalendar()
    store.eventSkeleton = { ...store.baseEvents.find((e) => e.id === 3)! }
    const wrapper = await mountSuspended(CalendarFormUpdateEvent, { attachTo: document.body })
    await wrapper.find("form").trigger("submit")

    await expectOneToast()
    await wrapper.find("form").trigger("submit")
    await vi.waitFor(() => expect(refused).toHaveBeenCalledTimes(2))
  })

  it("adds no toast when an event is dropped on another day", async () => {
    refuse("/api/calendars/events/3", "PATCH")
    const store = useCalendar()
    store.eventSkeleton = { ...store.baseEvents.find((e) => e.id === 3)! }
    const wrapper = await mountSuspended(CalendarStateMonthlyDayTile, {
      props: { date: { day: 20, month: 0, year: 5 } }
    })
    await wrapper.find(".tile").trigger("drop")
    await expectOneToast()
  })

  it("adds no toast when a new review or a public name is refused", async () => {
    refuse("/api/moderation/request-review")
    const notice = await mountSuspended(ModerationNotice, {
      props: { target: "world", targetId: 7, moderation: { hiddenAt: "2026-12-20T10:00:00Z" } }
    })
    await notice.get("button").trigger("click")
    await expectOneToast()

    refused.mockClear()
    useToast().toasts.value.splice(0)
    refuse("/api/account/profile", "PATCH")
    const form = await mountSuspended(AccountPublicName, {
      props: { profile: { name: "Tarn", nameRemoved: false, hasPublicWorld: false } }
    })
    await form.find("form").trigger("submit")
    await expectOneToast()
  })
})
