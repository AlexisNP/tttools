import { describe, expect, it } from "vitest"
import { htmlToSearchText, searchableText, toSearchText } from "~/utils/text/search"

describe("toSearchText", () => {
  it("ignores case, accents, ligatures, spaces and punctuation", () => {
    expect(toSearchText("L’Été de la Fête-Dieu")).toBe("letedelafetedieu")
    expect(toSearchText("Cœur d'Æther")).toBe("coeurdaether")
    expect(toSearchText("Ça")).toBe(toSearchText("ca"))
  })

  it("keeps letters of other scripts and digits", () => {
    expect(toSearchText("Москва 1147")).toBe("москва1147")
  })
})

describe("htmlToSearchText", () => {
  it("keeps the words of a description, not its tags or entities", () => {
    expect(
      htmlToSearchText(
        '<p>Une <strong>fête</strong> &amp; un <a href="https://x.test">lien</a></p>'
      )
    ).toBe("unefeteunlien")
  })
})

describe("searchableText", () => {
  it("drops case and accents", () => {
    expect(searchableText("Révolution Française")).toBe("revolution francaise")
    expect(searchableText("Selûne, Faerûn")).toBe("selune, faerun")
  })
})
