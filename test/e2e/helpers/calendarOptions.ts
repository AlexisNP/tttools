import type { createPage } from "@nuxt/test-utils/e2e"

type Page = Awaited<ReturnType<typeof createPage>>

/** Opens the calendar page's options, behind the gear; returns their dialog */
export async function openCalendarOptions(page: Page) {
  await page.getByTestId("calendar-options").first().click()
  const dialog = page.getByRole("dialog")
  await dialog.getByTestId("options-display").waitFor()
  return dialog
}

/** Shows the calendar page's month or year view, through its options, then closes them */
export async function showView(page: Page, view: "month" | "year") {
  const dialog = await openCalendarOptions(page)
  await dialog.getByTestId(`options-view-${view}`).click()
  await page.keyboard.press("Escape")
  await dialog.waitFor({ state: "detached" })
}
