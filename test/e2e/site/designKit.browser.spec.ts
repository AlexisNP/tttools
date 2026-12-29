import { mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { contrastRatio, type Rgba } from "../../../app/kit/color"
import { rpgColors } from "../../../models/Color"
import { WORLD_SCENES } from "../../../models/World"
import { RULES, violations, waitForCalm } from "../helpers/a11y"

/**
 * The design kit page (`/kit`, built in because global-setup builds with DESIGN_KIT=1). It
 * shows every UI component in every state, so axe runs on all of them at once here.
 */

type Page = Awaited<ReturnType<typeof createPage>>
type Mode = "light" | "dark" | "both"

const ONE_NAVBAR_RULES = ["landmark-unique", "landmark-banner-is-top-level"]

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
)

/** The sections linked from the kit's top bar */
const SECTIONS = [
  "foundations",
  "motifs",
  "actions",
  "fields",
  "disclosure",
  "overlays",
  "navigation",
  "feedback",
  "containers",
  "events",
  "calendar",
  "cards",
  "chrome",
  "app-inputs",
  "ad-hoc"
]

/** Where `KIT_SCREENSHOTS=<label>` puts its pictures */
const SCREENSHOTS = resolve(import.meta.dirname, "../../../.kit-screenshots")

const LINK_PREVIEWS = resolve(import.meta.dirname, "../../../public/images/previews")

/**
 * Cancels the animations that never end (the skeletons' pulse), which `waitForCalm` would wait
 * for forever. Skeletons hold no text, so axe loses nothing, and screenshots stop flickering.
 */
async function stopLoops(page: Page) {
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getTiming().iterations === Infinity) animation.cancel()
    }
  })
}

describe("design kit", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  async function open(
    mode: Mode,
    viewport = { width: 1440, height: 900 },
    deviceScaleFactor?: number
  ) {
    const page = await createPage(undefined, { viewport, deviceScaleFactor })
    page.setDefaultTimeout(15_000)
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])

    if (!process.env.KIT_SCREENSHOTS) {
      await page.route("https://picsum.photos/**", (request) =>
        request.fulfill({ contentType: "image/png", body: PNG })
      )
    }

    const errors: string[] = []
    const writes: string[] = []
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`))
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`console: ${message.text()}`)
    })
    page.on("request", (request) => {
      if (["POST", "PATCH", "PUT", "DELETE"].includes(request.method())) {
        writes.push(`${request.method()} ${request.url()}`)
      }
    })

    const response = await page.goto(url(`/kit?mode=${mode}`), { waitUntil: "hydration" })
    // The kit forces its colour mode once Nuxt is ready
    await page.waitForFunction(
      (dark) => document.documentElement.classList.contains("dark") === dark,
      mode === "dark"
    )
    await stopLoops(page)
    return { page, response, errors, writes }
  }

  it("loads every section without errors or writes", async () => {
    const { page, response, errors, writes } = await open("both")

    expect(response?.status()).toBe(200)
    for (const id of SECTIONS) {
      await expect(page.getByTestId(`kit-section-${id}`).count()).resolves.toBe(1)
    }
    const mirrored = await page.getByTestId("kit").getAttribute("data-kit-mirrored")
    expect(Number(mirrored)).toBeGreaterThan(0)

    await waitForCalm(page)
    expect(errors).toEqual([])
    expect(writes).toEqual([])
    await page.close()
  })

  it("hides none of its headings from screen readers", async () => {
    const { page } = await open("both")
    const kit = page.getByTestId("kit")
    const all = await kit.locator("h2:visible, h3:visible").allInnerTexts()
    const read = await kit.getByRole("heading").and(kit.locator("h2, h3")).allInnerTexts()
    expect(all.length).toBeGreaterThan(SECTIONS.length)
    expect(read).toEqual(all)
    await page.close()
  })

  it("forces the hover and focus states in the Button matrix", async () => {
    const { page } = await open("light")
    // Tailwind wraps hover styles in `@media (hover: hover)`, which headless Chromium may
    // report as unmet: the forced hover copies of those rules would then never apply
    const cdp = await page.context().newCDPSession(page)
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "hover", value: "hover" }]
    })

    const outline = page
      .getByTestId("kit-section-actions")
      .locator('[data-kit-theme="page"] table')
      .first()
      .locator("tbody tr")
      .nth(2)
    await expect(outline.locator("th").textContent()).resolves.toBe("outline")
    const style = (cell: number) =>
      outline
        .locator("td")
        .nth(cell)
        .locator("button")
        .evaluate((button) => {
          const { backgroundColor, boxShadow } = getComputedStyle(button)
          return { backgroundColor, boxShadow }
        })

    const [normal, hover, focus] = [await style(0), await style(1), await style(2)]
    expect(hover.backgroundColor).not.toBe(normal.backgroundColor)
    expect(normal.boxShadow).toBe("none")
    expect(focus.boxShadow).not.toBe("none")
    await page.close()
  })

  it("shows dark copies in both mode, and a dark page in dark mode", async () => {
    const both = await open("both")
    expect(await both.page.locator('[data-kit-theme="dark"].dark').count()).toBeGreaterThan(0)
    expect(await both.page.locator("html.dark").count()).toBe(0)
    await both.page.close()

    const dark = await open("dark")
    expect(await dark.page.locator("html.dark").count()).toBe(1)
    expect(await dark.page.locator('[data-kit-theme="dark"]').count()).toBe(0)
    await dark.page.close()
  })

  // Axe misses a private event's text on the sheet: the kit measures it next to each pigment
  it.each(["light", "dark"] as const)("keeps every pigment readable in %s mode", async (mode) => {
    const { page } = await open(mode)
    const ratios = page.getByTestId("kit-event-ratio")
    await expect
      .poll(() => ratios.allTextContents())
      .not.toContainEqual(expect.stringContaining("…"))
    expect(await ratios.count()).toBe(20)
    expect(
      await page.locator('[data-testid="kit-event-ratio"][data-low]').allTextContents()
    ).toEqual([])
    await page.close()
  })

  it.each(["light", "dark"] as const)(
    "keeps the faded text of every coloured card readable in %s mode",
    async (mode) => {
      const { page } = await open(mode)
      await page.addStyleTag({ content: "* { transition: none !important }" })
      const card = page.getByTestId("kit-section-cards").locator(".card-color").first()

      const measure = async () => {
        const colours = await card.evaluate((element, names) => {
          const context = document.createElement("canvas").getContext("2d")!
          const read = (colour: string) => {
            context.fillStyle = colour
            context.fillRect(0, 0, 1, 1)
            return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3), 1]
          }
          const text = element.querySelector('[data-testid="calendar-card-meta"]')!
          const kept = element.getAttribute("class")!
          const found = names.map((name) => {
            element.setAttribute("class", kept.replace(/element-\w+/, `element-${name}`))
            return {
              name,
              text: read(getComputedStyle(text).color),
              card: read(getComputedStyle(element).backgroundColor)
            }
          })
          element.setAttribute("class", kept)
          return found
        }, rpgColors)
        return colours.map(({ name, text, card }) => ({
          name,
          card: card.join(),
          ratio: contrastRatio(text as Rgba, card as Rgba)
        }))
      }

      const rest = await measure()
      await card.hover()
      const hovered = await measure()

      expect(new Set(rest.map((colour) => colour.card)).size).toBe(rpgColors.length)
      expect(hovered.map((colour) => colour.card)).not.toEqual(rest.map((colour) => colour.card))
      expect([...rest, ...hovered].filter(({ ratio }) => ratio < 4.5)).toEqual([])
      await page.close()
    }
  )

  it.each(["light", "dark"] as const)("passes axe in %s mode", async (mode) => {
    const { page } = await open(mode)
    const found = await violations(
      page,
      { include: ["html"], exclude: [["[data-kit-known-issue]"]] },
      RULES.filter((rule) => !ONE_NAVBAR_RULES.includes(rule))
    )
    expect(found).toEqual([])
    await page.close()
  })

  it.skipIf(!process.env.LINK_PREVIEWS)("saves the link previews", async () => {
    mkdirSync(LINK_PREVIEWS, { recursive: true })
    const { page } = await open("light", undefined, 3)
    await waitForCalm(page)

    for (const name of [...WORLD_SCENES, "site"]) {
      const frame = page.getByTestId(`link-preview-${name}`)
      await frame.evaluate((element) => {
        element.style.cssText = "position: fixed; top: 0; left: 0; width: 400px; z-index: 9999"
      })
      const picture = await frame.screenshot({ path: resolve(LINK_PREVIEWS, `${name}.png`) })
      await frame.evaluate((element) => element.removeAttribute("style"))
      expect([picture.readUInt32BE(16), picture.readUInt32BE(20)], name).toEqual([1200, 630])
      expect(picture.byteLength, name).toBeLessThan(300_000)
    }
    await page.close()
  })

  it.skipIf(!process.env.KIT_SCREENSHOTS)(
    "takes screenshots",
    async () => {
      const folder = resolve(SCREENSHOTS, process.env.KIT_SCREENSHOTS!)
      mkdirSync(folder, { recursive: true })

      for (const width of [1440, 375]) {
        for (const mode of ["light", "dark", "both"] as const) {
          const { page } = await open(mode, { width, height: 900 })
          await waitForCalm(page)
          await page.screenshot({
            path: resolve(folder, `kit-${mode}-${width}.png`),
            fullPage: true
          })
          await page.close()
        }
      }
    },
    300_000
  )
})
