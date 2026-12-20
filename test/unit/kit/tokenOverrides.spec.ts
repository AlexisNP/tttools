import { describe, expect, it } from "vitest"
import {
  emptyOverrides,
  isSafeUrl,
  overridesCss,
  parseOverrides,
  themeCss,
  type TokenOverrides
} from "~/kit/tokenOverrides"

const overrides: TokenOverrides = {
  light: { "--primary": "#ff0000" },
  dark: { "--primary": "hsl(0 100% 40%)", "--muted": "#222" },
  shared: { "--radius": "1rem" },
  fontUrl: "https://fonts.example.com/inter.css"
}

describe("overridesCss", () => {
  it("is empty without overrides", () => {
    expect(overridesCss(emptyOverrides())).toBe("")
  })

  it("keeps light values out of dark mode, and gives shared values to both", () => {
    expect(overridesCss(overrides)).toBe(
      [
        ":root:not(.dark) {\n  --primary: #ff0000;\n}",
        ".dark {\n  --primary: hsl(0 100% 40%);\n  --muted: #222;\n}",
        ":root,\n.dark {\n  --radius: 1rem;\n}"
      ].join("\n")
    )
  })

  it("only writes the modes that have values", () => {
    expect(overridesCss({ ...emptyOverrides(), dark: { "--muted": "#222" } })).toBe(
      ".dark {\n  --muted: #222;\n}"
    )
  })

  it("drops what could break out of its declaration", () => {
    const css = overridesCss({
      ...emptyOverrides(),
      light: { "--primary": "red; } body { display: none", "--bad name": "red", "--ok": " blue " }
    })
    expect(css).toBe(":root:not(.dark) {\n  --ok: blue;\n}")
  })
})

describe("themeCss", () => {
  it("writes theme.css's two rules, shared values in both, and the font as a note", () => {
    expect(themeCss(overrides)).toBe(
      [
        "/* Font stylesheet, to load in the app's head: https://fonts.example.com/inter.css */",
        ":root {\n  --primary: #ff0000;\n  --radius: 1rem;\n}",
        ".dark {\n  --primary: hsl(0 100% 40%);\n  --muted: #222;\n  --radius: 1rem;\n}"
      ].join("\n\n")
    )
  })

  it("is empty without overrides", () => {
    expect(themeCss(emptyOverrides())).toBe("")
  })

  it("writes a number such as the grain strength in its own mode's rule", () => {
    const grain = {
      ...emptyOverrides(),
      light: { "--grain-strength": "0.3" },
      dark: { "--grain-strength": "0.2" }
    }

    expect(themeCss(grain)).toBe(
      ":root {\n  --grain-strength: 0.3;\n}\n\n.dark {\n  --grain-strength: 0.2;\n}"
    )
    expect(parseOverrides(JSON.stringify(grain))).toEqual(grain)
  })
})

describe("parseOverrides", () => {
  it("reads back what was stored", () => {
    expect(parseOverrides(JSON.stringify(overrides))).toEqual(overrides)
    expect(parseOverrides(overrides)).toEqual(overrides)
  })

  it.each([null, undefined, "", "not json", "[]", 42, "null", { light: "red" }])(
    "gives empty overrides for %j",
    (stored) => {
      expect(parseOverrides(stored)).toEqual(emptyOverrides())
    }
  )

  it("drops unusable entries and keeps the rest", () => {
    expect(
      parseOverrides({
        light: { "--primary": "#f00", "--x": 3, "not-a-var": "red" },
        dark: [],
        fontUrl: "javascript:alert(1)"
      })
    ).toEqual({ ...emptyOverrides(), light: { "--primary": "#f00" } })
  })
})

describe("isSafeUrl", () => {
  it("takes web addresses only", () => {
    expect(isSafeUrl("https://fonts.example.com/a.css")).toBe(true)
    expect(isSafeUrl("http://localhost:3000/a.css")).toBe(true)
    expect(isSafeUrl("javascript:alert(1)")).toBe(false)
    expect(isSafeUrl("fonts.css")).toBe(false)
    expect(isSafeUrl("")).toBe(false)
  })
})
