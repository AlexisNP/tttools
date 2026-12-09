import type { createPage } from "@nuxt/test-utils/e2e"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * The calendar's sub-navigation: the viewed month (or year…), the « ‹ › » buttons, which move by
 * a year and a month in the month view, and around them the |‹ ›| buttons, which jump to the
 * previous and next event outside the view
 */
export function subnav(page: Page) {
  return {
    viewed: page.getByTestId("subnav-date"),
    prevEvent: page.getByTestId("subnav-prev-event"),
    pastFar: page.getByTestId("subnav-past-far"),
    previous: page.getByTestId("subnav-past-near"),
    next: page.getByTestId("subnav-future-near"),
    futureFar: page.getByTestId("subnav-future-far"),
    nextEvent: page.getByTestId("subnav-next-event")
  }
}
