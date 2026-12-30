import { describe, expect, it } from "vitest"
import { parsePronouns, shownPronouns } from "~/utils/character/characterPronouns"

describe("parsePronouns", () => {
  it("reads each set with its language, English when there is none", () => {
    expect(parsePronouns("they/them, FR : iel ,de:er/ihm,:it/its")).toEqual([
      { language: "en", words: "they/them" },
      { language: "fr", words: "iel" },
      { language: "de", words: "er/ihm" },
      { language: "en", words: "it/its" }
    ])
  })

  it("keeps long sets whole, and what follows a second colon", () => {
    expect(parsePronouns("fr:il/elle/iel/ael/ol/ul, en:he:him")).toEqual([
      { language: "fr", words: "il/elle/iel/ael/ol/ul" },
      { language: "en", words: "he:him" }
    ])
  })
})

describe("shownPronouns", () => {
  it.each([
    ["en:he/him, fr:il/lui", "il/lui", "he/him"],
    ["elle", "elle", "elle"],
    ["they/them, fr:iel", "iel", "they/them"],
    ["en:she/her, en:they/them, fr:elle", "elle", "she/her, they/them"],
    ["il/lui, en:he/him", "il/lui, he/him", "il/lui, he/him"],
    ["de:er/ihm", "er/ihm", "er/ihm"],
    [" FR : elle ,, en: ", "elle", "elle"],
    [":he/him", "he/him", "he/him"],
    ["fr:il:lui", "il:lui", "il:lui"],
    [", ,", "", ""],
    ["", "", ""],
    [null, "", ""],
    [undefined, "", ""]
  ])("shows %j to French, then English readers", (text, french, english) => {
    expect(shownPronouns(text, "fr")).toBe(french)
    expect(shownPronouns(text, "en")).toBe(english)
  })
})
