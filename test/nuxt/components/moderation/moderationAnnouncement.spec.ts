import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { EditorContent, type Editor } from "@tiptap/vue-3"
import { createError, readBody } from "h3"
import type { Announcement, AnnouncementRequest } from "@@/models/Announcement"
import AnnouncementPage from "#layers/moderation/app/pages/admin/announcement.vue"
import { useToast } from "~/components/ui/toast"
import { claims, OTHER_USER_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const release: Announcement = {
  id: 7,
  textFr: "<p>Nouvelle version à <strong>18 h</strong></p>",
  textEn: '<p>New release at <strong>6 pm</strong> <a href="/rules">Read more</a></p>',
  publishedAt: "2026-12-27T12:00:00Z",
  endsAt: "2026-12-27T15:00:00Z"
}

let current: Announcement | null
let failing: boolean
let sent: AnnouncementRequest[]
let removed: string[]
let page: Awaited<ReturnType<typeof mountSuspended>> | undefined

registerEndpoint("/api/announcement", () => ({ announcement: current }))
registerEndpoint("/api/admin/announcement", {
  method: "PUT",
  handler: async (event) => {
    const body = await readBody(event)
    sent.push(body)
    if (failing) throw createError({ statusCode: 500 })
    current = {
      ...release,
      id: 8,
      textFr: body.textFr,
      textEn: body.textEn,
      endsAt: body.hours ? release.endsAt : null
    }
    return current
  }
})
registerEndpoint("/api/admin/announcement/7", {
  method: "DELETE",
  handler: () => {
    removed.push("7")
    if (failing) throw createError({ statusCode: 500 })
    current = null
    return { ok: true }
  }
})
registerEndpoint("/api/admin/summary", () => ({
  openReports: 0,
  openReportItems: 0,
  waitingForReview: 0,
  reviewRequests: 0,
  hidden: 0
}))

const lastToast = () => {
  const [toast] = useToast().toasts.value
  return [toast?.title, toast?.variant]
}
const field = (name: "textFr" | "textEn") => byTestId(`announcement-${name}`)!
const area = (name: "textFr" | "textEn") => field(name).querySelector('[role="textbox"]')!

async function openPage() {
  page = await mountSuspended(AnnouncementPage, {
    route: "/admin/announcement",
    attachTo: document.body
  })
  await vi.waitFor(() => expect(document.querySelectorAll('[role="textbox"]')).toHaveLength(2))
  await flushPromises()
}

async function write(textFr: string, textEn: string) {
  const editors = page!.findAllComponents(EditorContent)
  for (const [i, html] of [textFr, textEn].entries()) {
    const editor = editors[i]!.props("editor") as Editor
    editor.commands.setContent(html, { emitUpdate: true })
    await flushPromises()
  }
}

async function publish() {
  byTestId("announcement-form")!.dispatchEvent(new Event("submit", { cancelable: true }))
  await flushPromises()
}

beforeEach(() => {
  user.value = { ...claims(OTHER_USER_ID), user_role: "admin" }
  current = null
  failing = false
  sent = []
  removed = []
  clearNuxtData("announcement")
  useToast().toasts.value.forEach(({ id }) => useToast().dismiss(id))
})

afterEach(() => {
  page?.unmount()
  page = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("announcement page", () => {
  it("says when nothing is shown, and offers three hours first", async () => {
    await openPage()

    expect(text(byTestId("announcement-none"))).toBe("No announcement is shown.")
    expect(byTestId("announcement-current")).toBeNull()
    expect(byTestId("announcement-duration-3")!.getAttribute("aria-checked")).toBe("true")
    expect(
      [...byTestId("announcement-form")!.querySelectorAll("label")].map((label) => text(label))
    ).toEqual(["1 hour", "3 hours", "1 day", "3 days", "7 days", "Until an admin removes it"])
    expect(byTestId("announcement-form")!.textContent).not.toContain("It will replace")
  })

  it("shows the announcement in both languages, and until when", async () => {
    current = release
    await openPage()
    await vi.waitFor(() => expect(byTestId("announcement-current")).not.toBeNull())

    const card = byTestId("announcement-current")!
    expect(text(card.querySelector('[lang="fr"]'))).toBe("Nouvelle version à 18 h")
    expect(text(card.querySelector('[lang="en"]'))).toBe("New release at 6 pm Read more")
    expect(card.querySelector("a")!.getAttribute("href")).toBe("/rules")
    expect(text(byTestId("announcement-dates"))).toMatch(
      /^Published on Dec 27, 2026, .+\. Shown until Dec 27, 2026, .+\.$/
    )
    expect(byTestId("announcement-form")!.textContent).toContain(
      "It will replace the announcement shown now."
    )
  })

  it("still shows it to an admin who closed the strip", async () => {
    current = release
    document.cookie = "tttools_announcement=7; path=/"
    await openPage()

    await vi.waitFor(() => expect(byTestId("announcement-current")).not.toBeNull())
    document.cookie = "tttools_announcement=; path=/; max-age=0"
  })

  it("publishes both texts for the hours chosen, then empties the form", async () => {
    await openPage()
    await write(release.textFr, release.textEn)
    expect(text(field("textFr"))).toContain("23 of 160 characters.")
    byTestId("announcement-duration-24")!.click()
    await flushPromises()
    await publish()

    await vi.waitFor(() =>
      expect(sent).toEqual([{ textFr: release.textFr, textEn: release.textEn, hours: 24 }])
    )
    await vi.waitFor(() => expect(byTestId("announcement-current")).not.toBeNull())
    expect(lastToast()).toEqual(["Announcement published", "success"])
    await vi.waitFor(() => expect(text(area("textFr"))).toBe(""))
    expect(text(area("textEn"))).toBe("")
    expect(byTestId("announcement-duration-3")!.getAttribute("aria-checked")).toBe("true")
    expect(byTestId("announcement-textFr-error")).toBeNull()
  })

  it("publishes without an end until an admin removes it", async () => {
    await openPage()
    await write("<p>Bonjour</p>", "<p>Hello</p>")
    byTestId("announcement-duration-none")!.click()
    await flushPromises()
    await publish()

    await vi.waitFor(() => expect(sent.map(({ hours }) => hours)).toEqual([null]))
    await vi.waitFor(() =>
      expect(text(byTestId("announcement-dates"))).toContain("Shown until an admin removes it.")
    )
  })

  it("names what is missing under its field, and goes to the first one", async () => {
    await openPage()
    await publish()

    const errors = () =>
      (["textFr", "textEn"] as const).map((name) => text(byTestId(`announcement-${name}-error`)))
    expect(errors()).toEqual([
      "Error: write the announcement in this language.",
      "Error: write the announcement in this language."
    ])
    expect(document.activeElement).toBe(area("textFr"))
    expect(area("textFr").getAttribute("aria-invalid")).toBe("true")
    expect(area("textFr").getAttribute("aria-describedby")).toContain("announcement-textFr-error")

    await write("<p>Bonjour</p>", `<p>${"a".repeat(161)}</p>`)
    expect(errors()).toEqual(["", "Error: the text is longer than 160 characters."])
    await publish()
    expect(document.activeElement).toBe(area("textEn"))
    expect(sent).toEqual([])
  })

  it("removes the announcement shown", async () => {
    current = release
    await openPage()
    await vi.waitFor(() => expect(byTestId("announcement-remove")).not.toBeNull())
    byTestId("announcement-remove")!.click()

    await vi.waitFor(() => expect(byTestId("announcement-none")).not.toBeNull())
    expect(removed).toEqual(["7"])
    expect(lastToast()).toEqual(["Announcement removed", "success"])
  })

  it("keeps the texts and the announcement shown when the site does not answer", async () => {
    current = release
    failing = true
    await openPage()
    await write("<p>Bonjour</p>", "<p>Hello</p>")
    await publish()

    await vi.waitFor(() =>
      expect(lastToast()).toEqual(["The announcement was not changed", "destructive"])
    )
    expect(text(area("textFr"))).toBe("Bonjour")
    expect(text(byTestId("announcement-current"))).toContain("New release at 6 pm")
    expect(byTestId<HTMLButtonElement>("announcement-publish")!.disabled).toBe(false)
  })
})
