import { describe, expect, it } from "vitest"
import { popoverSide } from "~/utils/browser/popoverSide"

const viewport = { width: 1440, height: 900 }
const at = (left: number, right: number, top = 400, bottom = top + 24) => ({
  left,
  right,
  top,
  bottom
})

describe("popoverSide", () => {
  it("opens on the preferred side when the popover fits there", () => {
    expect(popoverSide(at(800, 900), viewport, 440)).toBe("left")
    expect(popoverSide(at(800, 900), viewport, 440, "right")).toBe("right")
  })

  it("falls back to the other side", () => {
    // A day near the left edge of the screen
    expect(popoverSide(at(200, 340), viewport, 440)).toBe("right")
  })

  it("keeps clear of what is on the left of the screen", () => {
    expect(popoverSide(at(500, 600), { ...viewport, left: 280 }, 440)).toBe("right")
    expect(popoverSide(at(730, 830), { ...viewport, left: 280 }, 440)).toBe("left")
  })

  it("opens above or below when neither side has room", () => {
    // A bar spanning the whole row
    expect(popoverSide(at(190, 1400, 300), viewport, 440)).toBe("bottom")
    expect(popoverSide(at(190, 1400, 700), viewport, 440)).toBe("top")
  })
})
