import { describe, expect, it } from "vitest"
import { mentionedIds, withoutMentions } from "#shared/utils/mentions"

const mention = (id: string, name: string) => `<span data-character="${id}">${name}</span>`
const ILSE = mention("Ilse-000_01", "Ilse &amp; sons")
const HASK = mention("Hask0000002", "Hask")

describe("mentionedIds", () => {
  it("gives each character mentioned once, in the text's order", () => {
    expect(mentionedIds(`<p>${HASK} meets ${ILSE}.</p><p>${HASK} leaves.</p>`)).toEqual([
      "Hask0000002",
      "Ilse-000_01"
    ])
  })

  it.each([
    ["no description", null],
    ["no mention", "<p>Hask</p>"],
    ["an id that is too short", mention("Hask", "Hask")],
    ["an id that is too long", mention("Hask00000022", "Hask")],
    ["an id with other characters", mention("Hask,000002", "Hask")],
    ["a tag inside", mention("Hask0000002", "<b>Hask</b>")],
    ["a tag left open", '<p><span data-character="Hask0000002">Hask</p>'],
    ["other text that looks like one", "<p>data-character=&quot;Hask0000002&quot;</p>"]
  ])("finds none in %s", (_, html) => expect(mentionedIds(html)).toEqual([]))
})

describe("withoutMentions", () => {
  it("keeps the names, as they were written", () => {
    expect(withoutMentions(`<p>${ILSE} and <strong>${HASK}</strong></p>`)).toBe(
      "<p>Ilse &amp; sons and <strong>Hask</strong></p>"
    )
  })

  it("leaves the mentions to keep as they are", () => {
    expect(withoutMentions(`<p>${ILSE} and ${HASK}</p>`, (id) => id === "Hask0000002")).toBe(
      `<p>Ilse &amp; sons and ${HASK}</p>`
    )
  })
})
