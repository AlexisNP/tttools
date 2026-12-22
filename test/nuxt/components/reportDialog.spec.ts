import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, readBody, getQuery } from "h3"
import { REPORT_REASONS } from "@@/models/Moderation"
import { ModerationReportDialog } from "#components"
import { useToast } from "~/components/ui/toast"
import type { ReportItem } from "#layers/moderation/app/composables/useModeration"
import type { OwnReport } from "@@/models/Moderation"
import { claims, OTHER_USER_ID } from "../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const feast: ReportItem = {
  target: "event",
  targetId: 7,
  name: "Feast of Lanterns",
  calendarName: "Coast reckoning"
}

let mounted: { unmount: () => void } | undefined
let ownReport: OwnReport | null = null
let sent: unknown[] = []
let refusal: { code: string } | null = null

const dialog = () => document.body.querySelector<HTMLElement>('[role="dialog"]')
const byTestId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.body.querySelector<T>(`[data-testid="${id}"]`)

async function openReport(item: ReportItem = feast) {
  mounted = await mountSuspended(ModerationReportDialog, { attachTo: document.body })
  useModeration().openReport(item)
  await vi.waitFor(() => expect(dialog()).not.toBeNull())
  await flushPromises()
}

async function pick(reason: string) {
  byTestId(`report-reason-${reason}`)!.click()
  await flushPromises()
}

async function type(text: string) {
  const details = byTestId<HTMLTextAreaElement>("report-details")!
  details.value = text
  details.dispatchEvent(new Event("input"))
  await flushPromises()
}

async function send() {
  byTestId("report-send")!.click()
  await flushPromises()
}

beforeEach(() => {
  ownReport = null
  sent = []
  refusal = null
  registerEndpoint("/api/reports/mine", (event) => {
    const query = getQuery(event)
    return { report: query.target === feast.target ? ownReport : null }
  })
  registerEndpoint("/api/reports/create", {
    method: "POST",
    handler: async (event) => {
      const body = await readBody(event)
      if (refusal) {
        throw createError({
          statusCode: 401,
          data: { errors: [{ path: [], code: refusal.code, message: "Refusé" }] }
        })
      }
      sent.push(body)
      return { id: 1, ...body, status: "open", createdAt: "2026-12-18T10:00:00Z" }
    }
  })
})

afterEach(() => {
  useModeration().closeReport()
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  useToast().dismiss()
  user.value = null
})

describe("report dialog", () => {
  it("asks signed-out readers to sign in first", async () => {
    await openReport()

    expect(dialog()!.querySelector("h2")!.textContent).toContain("Sign in to report")
    expect(byTestId("report-sign-in")).not.toBeNull()
    expect(byTestId("report-signed-out")!.querySelector("a")!.getAttribute("href")).toBe("/about")
    expect(byTestId("report-form")).toBeNull()
  })

  it("names the item, an event with its calendar", async () => {
    user.value = claims(OTHER_USER_ID)
    await openReport()

    expect(dialog()!.querySelector("h2")!.textContent).toContain("Report this event")
    expect(dialog()!.textContent).toContain("Feast of Lanterns, in Coast reckoning")
    expect(dialog()!.querySelectorAll('[role="radio"]')).toHaveLength(REPORT_REASONS.length)
  })

  it("sends once a reason is picked, then closes and thanks", async () => {
    user.value = claims(OTHER_USER_ID)
    await openReport()

    expect(byTestId<HTMLButtonElement>("report-send")!.disabled).toBe(true)
    await pick("spam")
    expect(byTestId<HTMLButtonElement>("report-send")!.disabled).toBe(false)
    await type("  Ads everywhere  ")
    await send()

    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toEqual({
      target: "event",
      targetId: 7,
      reason: "spam",
      details: "Ads everywhere"
    })
    await vi.waitFor(() => expect(useModeration().reportOpen.value).toBe(false))
    expect(useToast().toasts.value[0]).toMatchObject({
      title: "Report sent",
      description: "Thank you. A moderator will look at it.",
      variant: "success"
    })
  })

  it("needs details for “Something else”, in a callout the field points to", async () => {
    user.value = claims(OTHER_USER_ID)
    await openReport()

    const details = byTestId<HTMLTextAreaElement>("report-details")!
    expect(details.getAttribute("aria-invalid")).toBeNull()
    expect(details.getAttribute("aria-describedby")).toBe("report-details-hint")

    await pick("other")
    await send()

    const callout = byTestId("report-details-error")!
    expect(callout.id).toBe("report-details-error")
    expect(callout.getAttribute("data-tone")).toBe("destructive")
    expect(callout.textContent).toContain("Tell us what is wrong")
    expect(details.getAttribute("aria-invalid")).toBe("true")
    expect(details.getAttribute("aria-describedby")).toBe("report-details-error")
    expect(sent).toHaveLength(0)

    await type("Copied from my campaign")
    expect(byTestId("report-details-error")).toBeNull()
    await send()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    await vi.waitFor(() => expect(useModeration().reportOpen.value).toBe(false))
  })

  it("tells readers they already reported it, when and why", async () => {
    user.value = claims(OTHER_USER_ID)
    ownReport = { reason: "copyright", createdAt: "2026-12-18T10:00:00Z" }
    await openReport()

    expect(dialog()!.querySelector("h2")!.textContent).toContain("You already reported this event")
    const text = byTestId("report-already")!.textContent!
    expect(text).toContain("Dec 18, 2026")
    expect(text).toContain("for someone else's work")
    expect(byTestId("report-form")).toBeNull()
  })

  it("shows the daily limit when the server refuses for it", async () => {
    user.value = claims(OTHER_USER_ID)
    refusal = { code: "report_limit" }
    await openReport({ target: "calendar", targetId: 42, name: "Test calendar" })

    expect(dialog()!.querySelector("h2")!.textContent).toContain("Report this calendar")
    await pick("spam")
    await send()

    await vi.waitFor(() => expect(byTestId("report-limit")).not.toBeNull())
    expect(dialog()!.querySelector("h2")!.textContent).toContain("That's 10 reports today")
  })

  it("switches to “already reported” when the server finds an open report", async () => {
    user.value = claims(OTHER_USER_ID)
    refusal = { code: "already_reported" }
    await openReport()
    ownReport = { reason: "spam", createdAt: "2026-12-18T10:00:00Z" }

    await pick("spam")
    await send()

    await vi.waitFor(() => expect(byTestId("report-already")).not.toBeNull())
  })

  it("says why in a toast when the server refuses for another reason", async () => {
    user.value = claims(OTHER_USER_ID)
    refusal = { code: "report_own_content" }
    await openReport()

    await pick("spam")
    await send()

    await vi.waitFor(() =>
      expect(useToast().toasts.value[0]).toMatchObject({
        title: "The report was not sent",
        description: "You cannot report your own content.",
        variant: "destructive"
      })
    )
    expect(byTestId("report-form")).not.toBeNull()
  })
})
