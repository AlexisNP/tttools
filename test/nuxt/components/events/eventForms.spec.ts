import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { enableAutoUnmount, flushPromises } from "@vue/test-utils"
import { readBody } from "h3"
import {
  CalendarFormCreateEvent,
  CalendarFormDeleteEvent,
  CalendarFormUpdateEvent,
  CalendarStateMonthlyDayTile
} from "#components"
import { useToast } from "~/components/ui/toast"
import { calendar } from "../../fixtures"

const failWith = (status: number, message: string) => () => {
  throw createError({ status, message })
}

beforeEach(() => {
  const store = useCalendar()
  store.setActiveCalendar(calendar())
  store.resetSkeleton()
  useToast().toasts.value.splice(0)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ""
})
enableAutoUnmount(afterEach)

describe("create event form", () => {
  async function mountForm() {
    const onCreated = vi.fn()
    const wrapper = await mountSuspended(CalendarFormCreateEvent, {
      props: { onEventCreated: onCreated },
      attachTo: document.body
    })
    return { wrapper, onCreated }
  }

  it("sends the title and the hidden flag, then reports the creation", async () => {
    let body: { event: { title: string; hidden: boolean } } | undefined
    registerEndpoint("/api/calendars/events/create", {
      method: "POST",
      handler: async (event) => {
        body = await readBody(event)
        return { id: 50, ...body!.event }
      }
    })
    const { wrapper, onCreated } = await mountForm()

    await wrapper.find("#new-event-title").setValue("Festival of lights")
    await wrapper.find("#new-event-visibility").trigger("click")
    await wrapper.find("form").trigger("submit")
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledOnce())

    expect(body?.event).toMatchObject({ title: "Festival of lights", hidden: true })
    expect(useCalendar().baseEvents.map((e) => e.id)).toContain(50)
  })

  it("shows the API error and stays open when the creation fails", async () => {
    registerEndpoint("/api/calendars/events/create", {
      method: "POST",
      handler: failWith(400, "Le titre est trop long")
    })
    const { wrapper, onCreated } = await mountForm()

    await wrapper.find("#new-event-title").setValue("Festival")
    await wrapper.find("form").trigger("submit")
    // The form shows the request error, not the server's message (see error.data.message)
    await vi.waitFor(() => expect(wrapper.text()).toContain('/api/calendars/events/create": 400'))

    expect(onCreated).not.toHaveBeenCalled()
  })
})

describe("create event form of a full calendar", () => {
  it("says the calendar has as many events as it can hold", async () => {
    registerEndpoint("/api/calendars/events/create", {
      method: "POST",
      handler: () => {
        throw createError({
          statusCode: 401,
          data: { errors: [{ path: [], code: "too_many_rows", message: "Trop" }] }
        })
      }
    })
    const wrapper = await mountSuspended(CalendarFormCreateEvent, { attachTo: document.body })

    await wrapper.find("#new-event-title").setValue("Festival")
    await wrapper.find("form").trigger("submit")

    await vi.waitFor(() =>
      expect(wrapper.text()).toContain(
        "This calendar has as many events as it can hold. Delete one to add another."
      )
    )
  })
})

describe("events of a hidden category", () => {
  const secret = { id: 9, name: "secret", color: "violet" as const, hidden: true }

  it("tells the GM the event is hidden anyway, unless they hide it themselves", async () => {
    const store = useCalendar()
    store.categories = [secret]
    store.eventSkeleton = {
      title: "Plot",
      startDate: { day: 1, month: 0, year: 5 },
      category: secret
    }
    const wrapper = await mountSuspended(CalendarFormCreateEvent, { attachTo: document.body })

    expect(wrapper.find('[data-testid="event-category-private"]').text()).toBe(
      "Secret is hidden, so only you will see this event. Close its eye to show the event without it."
    )

    await wrapper.find("#new-event-visibility").trigger("click")
    expect(wrapper.find('[data-testid="event-category-private"]').exists()).toBe(false)
  })

  it("says nothing for a public category", async () => {
    const store = useCalendar()
    store.eventSkeleton = { ...store.baseEvents.find((e) => e.id === 3)! }
    const wrapper = await mountSuspended(CalendarFormUpdateEvent, { attachTo: document.body })

    expect(wrapper.find('[data-testid="event-category-private"]').exists()).toBe(false)
  })
})

describe("delete event form", () => {
  async function mountForm() {
    const store = useCalendar()
    store.eventSkeleton = { ...store.baseEvents.find((e) => e.id === 3)! }
    store.isDeleteEventModalOpen = true
    return mountSuspended(CalendarFormDeleteEvent, { attachTo: document.body })
  }

  it("deletes the event, closes and confirms with a toast", async () => {
    registerEndpoint("/api/calendars/events/3", { method: "DELETE", handler: () => null })
    const wrapper = await mountForm()

    await wrapper.find("form").trigger("submit")
    await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))

    const store = useCalendar()
    expect(store.baseEvents.map((e) => e.id)).not.toContain(3)
    expect(store.isDeleteEventModalOpen).toBe(false)
    expect(useToast().toasts.value[0]?.title).toContain("Harvest")
  })

  it("shows the error, keeps the event and does not confirm when the deletion fails", async () => {
    registerEndpoint("/api/calendars/events/3", {
      method: "DELETE",
      handler: failWith(403, "Forbidden")
    })
    const wrapper = await mountForm()

    await wrapper.find("form").trigger("submit")
    await vi.waitFor(() => expect(wrapper.text()).toContain('/api/calendars/events/3": 403'))

    const store = useCalendar()
    expect(store.baseEvents.map((e) => e.id)).toContain(3)
    expect(store.isDeleteEventModalOpen).toBe(true)
    expect(useToast().toasts.value).toHaveLength(0)
  })
})

describe("update event form", () => {
  it("shows the server's date errors as translated toasts", async () => {
    registerEndpoint("/api/calendars/events/3", {
      method: "PATCH",
      handler: () => {
        throw createError({
          status: 401,
          statusMessage: "Validation Error",
          data: { errors: [{ path: ["event", "endDate"], code: "before_start", message: "…" }] }
        })
      }
    })
    const store = useCalendar()
    store.eventSkeleton = {
      ...store.baseEvents.find((e) => e.id === 3)!,
      endDate: { day: 1, month: 0, year: 5 }
    }
    const wrapper = await mountSuspended(CalendarFormUpdateEvent, { attachTo: document.body })

    await wrapper.find("form").trigger("submit")
    await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))

    expect(useToast().toasts.value[0]).toMatchObject({
      title: "The event was not updated",
      description: "The end date is before the start date.",
      variant: "destructive"
    })
  })

  const failed = {
    title: "The event was not updated",
    description: "Something went wrong. Try again in a moment.",
    variant: "destructive"
  }

  function editHarvest() {
    const store = useCalendar()
    store.eventSkeleton = { ...store.baseEvents.find((e) => e.id === 3)! }
    return store
  }

  it.each([
    ["the server fails", 500, undefined],
    ["the refusal has no text", 401, { errors: [{ path: ["event", "title"], code: "odd" }] }]
  ])("says the event was not saved when %s, and can be sent again", async (_, statusCode, data) => {
    const sent = vi.fn()
    registerEndpoint("/api/calendars/events/3", {
      method: "PATCH",
      handler: () => {
        sent()
        throw createError({ statusCode, data })
      }
    })
    const store = editHarvest()
    const wrapper = await mountSuspended(CalendarFormUpdateEvent, { attachTo: document.body })

    await wrapper.find("form").trigger("submit")
    await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))
    expect(useToast().toasts.value[0]).toMatchObject(failed)

    await wrapper.find("form").trigger("submit")
    await vi.waitFor(() => expect(sent).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(store.isUpdatingEvent).toBe(false))
  })

  it("says nothing when the save is cancelled", async () => {
    const store = editHarvest()
    const cause = new DOMException("The user aborted a request.", "AbortError")
    vi.spyOn(store, "updateEventFromSkeleton").mockRejectedValueOnce(
      Object.assign(new Error("<no response>"), { name: "FetchError", cause })
    )
    const wrapper = await mountSuspended(CalendarFormUpdateEvent, { attachTo: document.body })
    await wrapper.find("form").trigger("submit")
    await flushPromises()

    expect(store.updateEventFromSkeleton).toHaveBeenCalledOnce()
    expect(useToast().toasts.value).toHaveLength(0)
    expect(wrapper.emitted("event-updated")).toBeUndefined()
  })

  it("says so when an event dropped on another day is not saved", async () => {
    registerEndpoint("/api/calendars/events/3", {
      method: "PATCH",
      handler: failWith(500, "Oops")
    })
    editHarvest()
    const wrapper = await mountSuspended(CalendarStateMonthlyDayTile, {
      props: { date: { day: 20, month: 0, year: 5 } }
    })
    await wrapper.find(".tile").trigger("drop")
    await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))
    expect(useToast().toasts.value[0]).toMatchObject(failed)
  })
})
