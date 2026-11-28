import { beforeEach, describe, expect, it } from "vitest"
import { registerEndpoint } from "@nuxt/test-utils/runtime"
import { createPinia, setActivePinia } from "pinia"
import { readBody } from "h3"
import { calendar } from "../fixtures"

function setup() {
  const calendarStore = useCalendar()
  calendarStore.setActiveCalendar(calendar())
  return { calendarStore, store: useCategoryStore() }
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe("useCategoryStore", () => {
  it("does nothing without a skeleton", async () => {
    const { calendarStore, store } = setup()

    await store.addCategoryFromSkeleton()
    await store.updateCategoryFromSkeleton()
    await store.deleteCategoryFromSkeleton()

    expect(calendarStore.categories).toHaveLength(3)
  })

  it("adds a category to the active calendar", async () => {
    let body: unknown
    registerEndpoint("/api/calendars/categories/create", {
      method: "POST",
      handler: async (event) => {
        body = await readBody(event)
        return { id: 10, name: "naissance", color: "sky" }
      }
    })
    const { calendarStore, store } = setup()
    store.categorySkeleton = { name: "naissance", color: "sky" }

    await store.addCategoryFromSkeleton()

    expect(body).toEqual({ category: { name: "naissance", color: "sky" }, calendarId: 42 })
    expect(calendarStore.categories.map((c) => c.name)).toContain("naissance")
    expect(store.categorySkeleton).toBeNull()
    expect(store.isCreatingCategory).toBe(false)
  })

  it("updates a category, and the events using it", async () => {
    registerEndpoint("/api/calendars/categories/1", {
      method: "PATCH",
      handler: () => ({ id: 1, name: "décès", color: "rose" })
    })
    const { calendarStore, store } = setup()
    store.categorySkeleton = { id: 1, name: "décès", color: "rose" }

    await store.updateCategoryFromSkeleton()
    await nextTick()

    expect(calendarStore.categories.find((c) => c.id === 1)).toEqual({
      id: 1,
      name: "décès",
      color: "rose"
    })
    expect(calendarStore.baseEvents.find((e) => e.id === 2)?.category?.name).toBe("décès")
  })

  it("deletes a category", async () => {
    registerEndpoint("/api/calendars/categories/3", { method: "DELETE", handler: () => null })
    const { calendarStore, store } = setup()
    store.categorySkeleton = { id: 3, name: "commerce" }

    await store.deleteCategoryFromSkeleton()

    expect(calendarStore.categories.map((c) => c.id)).toEqual([1, 2])
    expect(store.isDeletingCategory).toBe(false)
  })

  it("rethrows API errors and leaves the categories and the skeleton as they were", async () => {
    registerEndpoint("/api/calendars/categories/2", {
      method: "PATCH",
      handler: () => {
        throw createError({ status: 403, message: "Not your calendar" })
      }
    })
    const { calendarStore, store } = setup()
    store.categorySkeleton = { id: 2, name: "nope" }

    await expect(store.updateCategoryFromSkeleton()).rejects.toThrow()

    expect(calendarStore.categories.find((c) => c.id === 2)?.name).toBe("fête")
    expect(store.categorySkeleton).toEqual({ id: 2, name: "nope" })
    expect(store.isUpdatingCategory).toBe(false)
    expect(store.operationInProgress).toBe(false)
  })
})
