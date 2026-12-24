import { beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import type { ModerationDecision } from "@@/models/Moderation"
import OtherDecision from "#layers/moderation/app/components/moderation/OtherDecision.vue"
import ReviewPanel from "#layers/moderation/app/components/moderation/ReviewPanel.vue"
import { claims, OTHER_USER_ID } from "../../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const MORGANE = { id: "morgane", username: "Morgane" }
const ME = { id: OTHER_USER_ID, username: "Me" }

const decision = (
  id: number,
  actor: ModerationDecision["actor"],
  action: ModerationDecision["action"] = "hide"
): ModerationDecision => ({
  id,
  action,
  target: "event",
  targetId: 9,
  note: null,
  banReasons: null,
  banExpiresAt: null,
  removedName: null,
  createdAt: new Date().toISOString(),
  actor
})

beforeEach(() => {
  user.value = { ...claims(OTHER_USER_ID), user_role: "moderator" }
})

describe("another moderator's decision", () => {
  const mountWith = (value: ModerationDecision | null) =>
    mountSuspended(OtherDecision, { props: { decision: value, name: "Market" } })
  const shown = (wrapper: Awaited<ReturnType<typeof mountWith>>) =>
    wrapper.find('[data-testid="other-decision"]')

  it("is told when it is made with the page open", async () => {
    const wrapper = await mountWith(null)
    expect(wrapper.attributes("role")).toBe("status")
    expect(shown(wrapper).exists()).toBe(false)

    await wrapper.setProps({ decision: decision(1, MORGANE) })
    expect(shown(wrapper).text()).toContain('Morgane hid the event "Market".')
    expect(shown(wrapper).text()).toContain("The page is up to date.")
  })

  it("is not told when it was made before", async () => {
    const wrapper = await mountWith(decision(1, MORGANE))
    await wrapper.setProps({ decision: decision(1, MORGANE) })
    expect(shown(wrapper).exists()).toBe(false)
  })

  it("is not told for one's own, which also clears the last one", async () => {
    const wrapper = await mountWith(null)
    await wrapper.setProps({ decision: decision(1, ME) })
    expect(shown(wrapper).exists()).toBe(false)

    await wrapper.setProps({ decision: decision(2, MORGANE, "restore") })
    expect(shown(wrapper).text()).toContain('Morgane restored the event "Market".')

    await wrapper.setProps({ decision: decision(3, ME) })
    expect(shown(wrapper).exists()).toBe(false)
  })

  it("names a moderator whose account is gone", async () => {
    const wrapper = await mountWith(null)
    await wrapper.setProps({ decision: decision(1, null) })
    expect(shown(wrapper).text()).toContain('A moderator hid the event "Market".')
  })
})

describe("report review panel", () => {
  it("leaves out the owner's review requests", async () => {
    const detail = (history: ModerationDecision[]) => ({
      target: "event" as const,
      targetId: 9,
      item: null,
      reports: [],
      history
    })
    const owner = { id: "gm", username: "GM" }
    const wrapper = await mountSuspended(ReviewPanel, {
      props: { detail: detail([decision(1, MORGANE)]) }
    })

    await wrapper.setProps({
      detail: detail([decision(2, owner, "request_review"), decision(1, MORGANE)])
    })
    expect(wrapper.find('[data-testid="other-decision"]').exists()).toBe(false)

    await wrapper.setProps({
      detail: detail([
        decision(3, MORGANE, "restore"),
        decision(2, owner, "request_review"),
        decision(1, MORGANE)
      ])
    })
    expect(wrapper.find('[data-testid="other-decision"]').text()).toContain("Morgane restored")
  })
})
