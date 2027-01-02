import { readFile } from "node:fs/promises"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { strFromU8, unzipSync } from "fflate"
import {
  admin,
  createCalendar,
  createCharacter,
  createEvent,
  createSection,
  createUser,
  createWorld,
  deleteUser,
  removePortraitFiles,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

describe("account settings", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  describe.each([
    { width: 1440, height: 900 },
    { width: 375, height: 812 }
  ])("at $width px", (viewport) => {
    let user: TestUser
    let worldId: number
    let calendar: Awaited<ReturnType<typeof createCalendar>>
    let characterId: number

    beforeAll(async () => {
      user = await createUser("Leaving GM")
      worldId = (await createWorld(user)).id
      calendar = await createCalendar(worldId)
      await createEvent(calendar.id, "Market day")
      await createEvent(calendar.id, "Secret meeting", undefined, { hidden: true })
      characterId = (await createCharacter(worldId, "Ysolde Marrow", { hidden: true })).id
      await createSection(characterId, "Secrets", { content: "<p>She sank it.</p>", hidden: true })
      const portrait = `${characterId}/portrait.webp`
      const { error: uploadError } = await admin.storage
        .from("character-portraits")
        .upload(portrait, new Blob(["image"], { type: "image/webp" }))
      if (uploadError) throw uploadError
      const { error } = await admin
        .from("characters")
        .update({ portrait_path: portrait })
        .eq("id", characterId)
      if (error) throw error
    })
    afterAll(async () => {
      await removePortraitFiles(characterId)
      await deleteUser(user)
    })

    async function open(path: string, as?: TestUser) {
      const page = await createPage(undefined, { viewport })
      page.setDefaultTimeout(10_000)
      await page
        .context()
        .addCookies([
          { name: "tttools_lang", value: "en", url: url("/") },
          ...(as?.cookies ?? []).map((c) => ({ ...c, url: url("/") }))
        ])
      await page.goto(url(path), { waitUntil: "hydration" })
      return page
    }

    const pathOf = (page: Page) => new URL(page.url()).pathname.replace(/(.)\/$/, "$1")

    async function visitorTitle() {
      const page = await open(`/calendars/${calendar.short_id}`)
      const title = await page.title()
      await page.close()
      return title
    }

    async function closeAccount(page: Page) {
      await page.getByTestId("account-delete").click()
      await page.getByTestId("account-delete-confirm").click()
      await page.getByTestId("account-closed").waitFor()
    }

    async function downloadArchive(page: Page) {
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        page.getByTestId("account-export").click()
      ])
      expect(file.suggestedFilename()).toMatch(/^tttools-data-\d{4}-\d{2}-\d{2}\.zip$/)
      return unzipSync(await readFile(await file.path()))
    }

    it("downloads everything the account holds, private content included", async () => {
      const page = await open("/my/account", user)
      const files = await downloadArchive(page)
      const calendarPath = Object.keys(files).find((path) =>
        path.startsWith(`calendars/${calendar.id}-`)
      )!
      const charactersPath = Object.keys(files).find((path) =>
        path.startsWith(`characters/${worldId}-`)
      )!
      expect(Object.keys(files).sort()).toEqual(
        ["README.txt", calendarPath, charactersPath, "data.json"].sort()
      )
      const characters = unzipSync(files[charactersPath]!)
      expect(Object.keys(characters).sort()).toEqual(["characters.json", "portraits/1.webp"])
      expect(strFromU8(characters["portraits/1.webp"]!)).toBe("image")
      expect(JSON.parse(strFromU8(characters["characters.json"]!)).characters).toMatchObject([
        { name: "Ysolde Marrow", hidden: true, portrait: "portraits/1.webp" }
      ])

      const data = JSON.parse(strFromU8(files["data.json"]!))
      expect(data.account.email).toBe(user.email)
      expect(data.worlds.map(({ id }: { id: number }) => id)).toEqual([worldId])
      expect(data.worlds[0].characters[0]).toMatchObject({
        name: "Ysolde Marrow",
        sections: [{ title: "Secrets", content: "<p>She sank it.</p>" }]
      })
      const exported = JSON.parse(strFromU8(files[calendarPath]!))
      expect(exported.calendar.events.map(({ title }: { title: string }) => title).sort()).toEqual([
        "Market day",
        "Secret meeting"
      ])
      await page.close()
    })

    it("closes the account, hides its calendar, restores it, then closes it again", async () => {
      expect(await visitorTitle()).toContain(calendar.name)

      const page = await open("/my", user)
      expect(pathOf(page)).toBe("/my")
      await page.goto(url("/my/account"), { waitUntil: "hydration" })
      await closeAccount(page)
      expect(await visitorTitle()).toContain("Calendar not found")
      expect(Object.keys(await downloadArchive(page)).map((path) => path.split("/")[0])).toEqual(
        expect.arrayContaining(["README.txt", "data.json", "calendars", "characters"])
      )

      for (const path of ["/my", `/my/worlds/${worldId}`, `/my/calendars/${calendar.id}`]) {
        await page.goto(url(path), { waitUntil: "hydration" })
        expect(pathOf(page), path).toBe("/my/account")
      }
      expect(await visitorTitle(), "signing in does not restore it").toContain("Calendar not found")

      await page.getByTestId("account-restore").click()
      await page.getByTestId("account-delete").waitFor()
      expect(await page.getByTestId("account-closed").count()).toBe(0)
      expect(await visitorTitle()).toContain(calendar.name)
      await page.goto(url("/my"), { waitUntil: "hydration" })
      expect(pathOf(page)).toBe("/my")

      await page.goto(url("/my/account"), { waitUntil: "hydration" })
      await closeAccount(page)
      expect(await visitorTitle()).toContain("Calendar not found")
      await page.getByTestId("account-sign-out").click()
      await expect.poll(() => pathOf(page)).toBe("/")
      await page.close()
    })

    it("keeps the account when the dialog is left without confirming", async () => {
      const other = await createUser("Undecided GM")
      try {
        const page = await open("/my/account", other)
        await page.getByTestId("account-delete").click()
        await page
          .getByTestId("account-delete-dialog")
          .getByRole("button", { name: "Back" })
          .click()
        await expect.poll(() => page.getByTestId("account-delete-dialog").count()).toBe(0)
        await page.goto(url("/my"), { waitUntil: "hydration" })
        expect(pathOf(page)).toBe("/my")
        await page.close()
      } finally {
        await deleteUser(other)
      }
    })
  })
})
