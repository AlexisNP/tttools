import type { createPage } from "@nuxt/test-utils/e2e"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * Opens the creation form of a blank calendar from the world page: the "Add a calendar" card
 * opens the template chooser, whose blank calendar opens the form. Returns the form's dialog.
 */
export async function openBlankCalendarForm(page: Page) {
  // The card is covered by a transparent button that takes the click
  await page
    .locator("li", { has: page.getByText(/Add (a|your first) calendar/) })
    .locator("button")
    .first()
    .click()
  await page.getByTestId("template-blank").click()
  return page.getByRole("alertdialog")
}

/**
 * Opens the update form of the calendar named `name` from the world page, through its card's
 * menu. Returns the form's dialog.
 */
export async function openCalendarUpdateForm(page: Page, name: string) {
  await page.locator("li", { hasText: name }).getByTestId("calendar-card-menu").click()
  await page.getByTestId("calendar-card-edit").click()
  return page.getByRole("alertdialog")
}
