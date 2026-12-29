import type { createPage } from "@nuxt/test-utils/e2e"
import axe, { type SerialContextObject, type SerialSelector } from "axe-core"

type Page = Awaited<ReturnType<typeof createPage>>

/** The rules every page passes: add one once its pages are fixed */
export const RULES = [
  "html-has-lang",
  "button-name",
  "link-name",
  "aria-dialog-name",
  "region",
  "landmark-one-main",
  "landmark-unique",
  "landmark-no-duplicate-main",
  "landmark-main-is-top-level",
  "landmark-banner-is-top-level",
  "landmark-complementary-is-top-level",
  "landmark-contentinfo-is-top-level",
  "color-contrast"
]

/** Waits until nothing moves on the page for a few frames in a row */
export async function waitForCalm(page: Page) {
  // Mid-fade, text is lighter than its colour: contrast is only measured once nothing moves.
  // A Vue transition (the sidebar's user name fading in, once mounted in the browser) only
  // starts its CSS transition a frame after it begins: its classes are waited for too, and
  // the page must stay still for a few frames in a row
  await page.evaluate(() => ((window as unknown as { calmFrames: number }).calmFrames = 0))
  await page.waitForFunction(() => {
    const state = window as unknown as { calmFrames: number }
    const calm =
      document.getAnimations().every((animation) => animation.playState !== "running") &&
      !document.querySelector('[class*="-enter-"], [class*="-leave-"]')
    state.calmFrames = calm ? state.calmFrames + 1 : 0
    return state.calmFrames >= 3
  })
}

/**
 * The rules' violations in `context`, one line per element, readable in a failed test. The
 * context is sent to the page, so it is made of selectors only.
 */
export async function violations(
  page: Page,
  context: SerialSelector | SerialContextObject = "html",
  rules = RULES
) {
  await waitForCalm(page)
  await page.addScriptTag({ content: axe.source })
  return page.evaluate(
    async ({ context, rules }) => {
      const { axe } = window as unknown as { axe: typeof import("axe-core") }
      const result = await axe.run(context, { runOnly: rules })
      return result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))
    },
    { context, rules }
  )
}
