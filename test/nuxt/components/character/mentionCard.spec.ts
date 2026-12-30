import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import MentionCard from "~/components/character/MentionCard.vue"
import RichText from "~/components/global/RichText.vue"

const hask = { id: 2, shortId: "Hask0000002", name: "Hask", hidden: false }
const to = "/characters/Hask0000002"

afterEach(() => vi.restoreAllMocks())

describe("the character's card", () => {
  it("shows the name, the summary and the years", async () => {
    const card = await mountSuspended(MentionCard, {
      props: {
        character: {
          ...hask,
          description: "Keeps the third bridge.",
          birth: { day: 1, month: 0, year: 1377 },
          death: { day: 1, month: 0, year: 1449 }
        },
        to
      }
    })
    expect(card.text()).toContain("Hask")
    expect(card.text()).toContain("Keeps the third bridge.")
    expect(card.text()).toMatch(/1377.*1449/)
    expect(card.text()).not.toContain("Private character")
    expect(card.find("a").exists()).toBe(false)
  })

  it("shows the pronouns, when there are some", async () => {
    const mount = (pronouns?: string) =>
      mountSuspended(MentionCard, { props: { character: { ...hask, pronouns }, to } })
    const line = '[data-testid="character-card-pronouns"]'
    expect((await mount("en:he/him, fr:il/lui")).get(line).text()).toMatch(/^Pronouns\s*he\/him$/)
    expect((await mount()).find(line).exists()).toBe(false)
  })

  it("tells the GM the character is private or hidden by moderation", async () => {
    const card = await mountSuspended(MentionCard, {
      props: {
        character: { ...hask, hidden: true, moderation: { hiddenAt: "2026-06-15T10:00:00Z" } },
        to
      }
    })
    expect(card.text()).toContain("Private character")
    expect(card.text()).toContain("This character is hidden by moderation")
  })

  it("tells the GM the character is private when its category is", async () => {
    const card = await mountSuspended(MentionCard, {
      props: { character: { ...hask, categories: [{ id: 4, name: "traitors", hidden: true }] }, to }
    })
    expect(card.text()).toContain("Private character")
  })

  it("links to the character's page when it has its button", async () => {
    const card = await mountSuspended(MentionCard, {
      props: { character: hask, to, withButton: true }
    })
    expect(card.get("a").attributes("href")).toBe(to)
    expect(card.get("a").text()).toBe("See the character")
  })
})

describe("a mention in a rich text", () => {
  const html = '<p><span data-character="Hask0000002">Hask</span> waits.</p>'

  it("stays plain text without the function that finds characters", async () => {
    const text = await mountSuspended(RichText, { props: { html } })
    expect(text.html()).not.toContain("character-mention")
    expect(text.text()).toBe("Hask waits.")
  })

  it.each([
    ["fails", false],
    ["had failed before the page was ready", true]
  ])("keeps the name alone when the portrait %s", async (_, complete) => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(complete)
    const text = await mountSuspended(RichText, {
      props: { html, mention: () => ({ name: "Hask", to, portrait: "/missing.webp" }) }
    })
    const link = text.get("a.character-mention")
    expect(link.find("img").exists()).toBe(!complete)

    if (!complete) link.get("img").element.dispatchEvent(new Event("error"))
    expect(link.find("img").exists()).toBe(false)
    expect(link.text()).toBe("Hask")
  })
})
