import type { Zippable } from "fflate"
import type { AccountExport } from "@@/models/Account"
import { WORLD_BANNER_BUCKET } from "@@/models/World"

export function useAccountExport() {
  const { t, locale } = useI18n()
  const readImage = useStoredImage()
  const exporting = ref(false)

  function readme(now: Date): string {
    return [
      t("account.export.readme.title", { date: formatDateTime(now.toISOString(), locale.value) }),
      t("account.export.readme.data"),
      t("account.export.readme.calendars"),
      t("account.export.readme.characters"),
      t("account.export.readme.banners"),
      t("account.export.readme.reports")
    ].join("\n")
  }

  async function exportAccount(): Promise<{ skipped: string[] }> {
    const skipped: string[] = []
    if (exporting.value) return { skipped }
    exporting.value = true

    try {
      const now = new Date()
      const [data, { strToU8, zipSync }] = await Promise.all([
        $fetch<AccountExport>("/api/account/export"),
        import("fflate")
      ])
      const files: Zippable = {
        "README.txt": strToU8(readme(now)),
        "data.json": strToU8(JSON.stringify(data, null, 2))
      }

      for (const world of data.worlds) {
        for (const { id, name } of world.calendars) {
          const path = accountCalendarPath(id, name, now)
          try {
            const calendar = toCalendarExport(await fullCalendar(id), { withPrivate: true, now })
            files[path] = strToU8(JSON.stringify(calendar, null, 2))
          } catch {
            skipped.push(path)
          }
        }

        if (world.characters.length) {
          const path = accountCharactersPath(world.id, world.name, now)
          try {
            const stored = await readCharactersWorld(world.id)
            if (!stored.characters.length) throw new Error("The characters could not be read")
            const characters = await charactersArchive(stored.characters, stored, {
              withPrivate: true,
              now,
              readImage
            })
            files[path] = [zipSync(characters.files, { level: 9 }), { level: 0 }]
            skipped.push(
              ...characters.skipped.map((name) =>
                t("account.export.skippedPortrait", { file: path, name })
              )
            )
          } catch {
            skipped.push(path)
          }
        }

        if (world.banner_path) {
          const path = accountBannerPath(world.id, world.banner_path)
          try {
            files[path] = [await readImage(WORLD_BANNER_BUCKET, world.banner_path), { level: 0 }]
          } catch {
            skipped.push(path)
          }
        }
      }

      const archive = zipSync(files, { level: 9 })
      download(
        new Blob([archive as Uint8Array<ArrayBuffer>], { type: "application/zip" }),
        accountExportFileName(now)
      )
      return { skipped }
    } finally {
      exporting.value = false
    }
  }

  return { exporting: readonly(exporting), exportAccount }
}
