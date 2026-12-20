import { describe, expect, it } from "vitest"
import { blend, contrastRatio, relativeLuminance, toHex, type Rgba } from "~/kit/color"

const white: Rgba = [255, 255, 255, 1]
const black: Rgba = [0, 0, 0, 1]
const grey: Rgba = [0x76, 0x76, 0x76, 1]

describe("contrastRatio", () => {
  it("gives 21 for white on black and 1 for a colour on itself", () => {
    expect(contrastRatio(white, black)).toBe(21)
    expect(contrastRatio(grey, grey)).toBe(1)
  })

  it("matches a known pair: #767676 on white is just above 4.5", () => {
    expect(contrastRatio(grey, white)).toBe(4.54)
  })

  it("does not depend on the order", () => {
    expect(contrastRatio(white, grey)).toBe(contrastRatio(grey, white))
  })

  it("blends a translucent colour over the other first", () => {
    expect(contrastRatio([0, 0, 0, 0], white)).toBe(1)
    expect(contrastRatio([0, 0, 0, 0.5], white)).toBe(
      contrastRatio(blend([0, 0, 0, 0.5], white), white)
    )
  })
})

describe("relativeLuminance", () => {
  it("is 0 for black and 1 for white", () => {
    expect(relativeLuminance(black)).toBe(0)
    expect(relativeLuminance(white)).toBeCloseTo(1)
  })
})

describe("toHex", () => {
  it("writes #rrggbb", () => {
    expect(toHex([101, 230, 166, 1])).toBe("#65e6a6")
  })
})
