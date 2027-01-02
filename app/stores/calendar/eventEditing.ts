import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent, EventChanges } from "@@/models/CalendarEvent"
import { eventCategories, isSecretCategory } from "@@/models/Category"
import { movedEventDates } from "#shared/utils/calendar"
import type { CalendarEvents } from "./events"
import type { CalendarStructure } from "./structure"

/** The event being created, edited or deleted, and the requests that save it */
export function useCalendarEventEditing({
  activeCalendar,
  defaultDate,
  frame,
  weekLength,
  baseEvents
}: Pick<CalendarStructure, "activeCalendar" | "defaultDate" | "frame" | "weekLength"> &
  Pick<CalendarEvents, "baseEvents">) {
  const lastActiveEvent = ref<CalendarEvent | null>()
  const isCreatingEvent = ref<boolean>(false)
  const isUpdatingEvent = ref<boolean>(false)
  const isDeletingEvent = ref<boolean>(false)
  const isDraggingEvent = ref<boolean>(false)
  const operationInProgress = computed<boolean>(
    () => isCreatingEvent.value || isUpdatingEvent.value || isDeletingEvent.value
  )
  let abortController: AbortController | null = null

  /** The event the create, edit and delete forms work on */
  const eventSkeleton = ref<CalendarEvent>({
    title: "",
    startDate: defaultDate.value,
    hidden: false
  })

  function resetSkeleton() {
    eventSkeleton.value = { title: "", startDate: defaultDate.value, hidden: false }
  }

  function skeletonBody() {
    const { category: _, secondaryCategories: __, ...event } = eventSkeleton.value
    const linked = eventCategories(eventSkeleton.value).filter(({ id }) => id !== undefined)
    return {
      event: {
        ...event,
        categoryIds: linked.map(({ id }) => id),
        secretCategoryIds: linked.filter(isSecretCategory).map(({ id }) => id)
      },
      calendarId: activeCalendar.value?.id
    }
  }

  /** Creates the skeleton event: the form has checked it beforehand */
  async function submitSkeleton() {
    abortController = new AbortController()
    isCreatingEvent.value = true

    try {
      const res = await $fetch("/api/calendars/events/create", {
        method: "POST",
        body: skeletonBody(),
        signal: abortController.signal
      })

      baseEvents.value.push(res)
    } catch (err) {
      // A request cancelled by the user is not an error; anything else goes to the form
      if (!abortController?.signal.aborted) throw err
    } finally {
      abortController = null
      isCreatingEvent.value = false
    }
  }

  async function updateEventFromSkeleton() {
    abortController = new AbortController()
    isUpdatingEvent.value = true

    try {
      const res = await $fetch(`/api/calendars/events/${eventSkeleton.value.id}`, {
        method: "PATCH",
        body: skeletonBody(),
        signal: abortController.signal
      })

      const eventIndex = baseEvents.value.findIndex((e) => e.id === eventSkeleton.value.id)
      baseEvents.value[eventIndex] = res

      return res
    } finally {
      abortController = null
      isUpdatingEvent.value = false
    }
  }

  async function reloadEvents(id: number | undefined) {
    const { data } = await tryCatch(
      $fetch<{ data: Calendar | null }>("/api/calendars/query", { query: { id, full: true } })
    )
    if (data?.data && activeCalendar.value?.id === id) baseEvents.value = data.data.events
  }

  async function updateEvents(ids: number[], changes: EventChanges) {
    isUpdatingEvent.value = true
    const calendarId = activeCalendar.value?.id

    try {
      await $fetch(`/api/calendars/${calendarId}/events`, {
        method: "PATCH",
        body: { ids, changes }
      })

      const { hidden, location, shift, ...categoryChanges } = changes
      const changed: Partial<CalendarEvent> = {
        ...(hidden !== undefined && { hidden }),
        ...(location !== undefined && { location: location ?? undefined })
      }
      const newDates = (event: CalendarEvent): Partial<CalendarEvent> => {
        const moved = shift && movedEventDates(event, shift, frame.value, weekLength.value)
        return moved && "dates" in moved
          ? { ...moved.dates, orphaned: false, removedMonths: null }
          : {}
      }
      const updated = new Set(ids)
      baseEvents.value = toRaw(baseEvents.value).map((event) => {
        if (!event.id || !updated.has(event.id)) return event
        const saved = toRaw(event)
        return { ...saved, ...changed, ...newDates(saved) }
      })

      if (Object.keys(categoryChanges).length) await reloadEvents(calendarId)
    } finally {
      isUpdatingEvent.value = false
    }
  }

  async function deleteEventFromSkeleton() {
    abortController = new AbortController()
    isDeletingEvent.value = true

    try {
      await $fetch(`/api/calendars/events/${eventSkeleton.value.id}`, {
        method: "DELETE",
        signal: abortController.signal
      })

      const eventIndex = baseEvents.value.findIndex((e) => e.id === eventSkeleton.value.id)
      baseEvents.value.splice(eventIndex, 1)
    } catch (err) {
      // A request cancelled by the user is not an error; anything else goes to the form
      if (!abortController?.signal.aborted) throw err
    } finally {
      abortController = null
      isDeletingEvent.value = false
    }
  }

  async function deleteEvents(ids: number[]) {
    isDeletingEvent.value = true

    try {
      await $fetch(`/api/calendars/${activeCalendar.value?.id}/events`, {
        method: "DELETE",
        body: { ids }
      })

      const deleted = new Set(ids)
      baseEvents.value = toRaw(baseEvents.value).filter(({ id }) => !id || !deleted.has(id))
    } finally {
      isDeletingEvent.value = false
    }
  }

  function cancelLatestRequest() {
    if (abortController) {
      abortController.abort()
    }
  }

  return {
    lastActiveEvent,
    isCreatingEvent,
    isUpdatingEvent,
    isDeletingEvent,
    isDraggingEvent,
    operationInProgress,
    eventSkeleton,
    resetSkeleton,
    submitSkeleton,
    updateEventFromSkeleton,
    updateEvents,
    deleteEventFromSkeleton,
    deleteEvents,
    cancelLatestRequest
  }
}

export type CalendarEventEditing = ReturnType<typeof useCalendarEventEditing>
