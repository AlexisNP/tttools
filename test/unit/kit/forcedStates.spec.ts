import { describe, expect, it } from "vitest"
import { forcedSelector, splitSelectorList } from "~/kit/forcedStates"

const hover = ':is([data-kit-state~="hover"] *)'
const focus = ':is([data-kit-state~="focus"] *)'
const active = ':is([data-kit-state~="active"] *)'

describe("splitSelectorList", () => {
  it("splits a list on its top-level commas", () => {
    expect(splitSelectorList(".a, .b,.c")).toEqual([".a", ".b", ".c"])
  })

  it("keeps commas inside parentheses and brackets", () => {
    expect(splitSelectorList('.a:is(.b, .c), .d[title="x,y"]')).toEqual([
      ".a:is(.b, .c)",
      '.d[title="x,y"]'
    ])
  })

  it("skips escaped characters", () => {
    expect(splitSelectorList(".w-\\[1\\,2\\], .b")).toEqual([".w-\\[1\\,2\\]", ".b"])
  })
})

describe("forcedSelector", () => {
  it("forces a hover", () => {
    expect(forcedSelector(".a:hover")).toBe(`.a${hover}`)
  })

  it("leaves the escaped colons of Tailwind class names", () => {
    expect(forcedSelector(".hover\\:bg-x:hover")).toBe(`.hover\\:bg-x${hover}`)
    expect(forcedSelector('.data-\\[state\\=on\\]\\:hover\\:bg-x[data-state="on"]:hover')).toBe(
      `.data-\\[state\\=on\\]\\:hover\\:bg-x[data-state="on"]${hover}`
    )
  })

  it("forces every kind of focus as focus", () => {
    expect(forcedSelector(".x:focus-visible")).toBe(`.x${focus}`)
    expect(forcedSelector(".x:focus")).toBe(`.x${focus}`)
    expect(forcedSelector(".x:focus-within")).toBe(`.x${focus}`)
  })

  it("forces a pressed state", () => {
    expect(forcedSelector(".x:active")).toBe(`.x${active}`)
  })

  it("forces pseudo-classes inside :has(), :not() and :is()", () => {
    expect(forcedSelector(".x:has(*:focus-visible)")).toBe(`.x:has(*${focus})`)
    expect(forcedSelector(".x:hover:not(:focus-within)")).toBe(`.x${hover}:not(${focus})`)
    expect(forcedSelector(".a:is(:hover, :focus-visible)")).toBe(`.a:is(${hover}, ${focus})`)
  })

  it("forces a nested rule", () => {
    expect(forcedSelector("&:hover")).toBe(`&${hover}`)
  })

  it("keeps only the selectors of a list that use a forced state", () => {
    expect(forcedSelector(".a:hover, .b")).toBe(`.a${hover}`)
  })

  it("gives nothing when no state is forced, or for a forced copy", () => {
    expect(forcedSelector(".a, .b::before")).toBeNull()
    expect(forcedSelector(".x:hover-like")).toBeNull()
    expect(forcedSelector(`.a${hover}`)).toBeNull()
  })
})
