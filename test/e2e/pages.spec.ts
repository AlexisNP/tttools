import { describe, expect, inject, it } from "vitest"
import { $fetch, createPage, setup } from "@nuxt/test-utils/e2e"

describe("public pages", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  it("renders the home page on the server", async () => {
    const html = await $fetch<string>("/")

    expect(html).toContain("TTTools")
  })

  it("hydrates the home page in a browser", async () => {
    const page = await createPage("/")

    expect(await page.title()).toContain("TTTools")
    await page.close()
  })
})
