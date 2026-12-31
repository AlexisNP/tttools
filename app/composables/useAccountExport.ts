import type { Zippable } from "fflate"
import type { AccountExport, AccountExportWorld } from "@@/models/Account"
import { CHARACTER_PORTRAIT_BUCKET } from "@@/models/Characters"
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
      t("account.export.readme.banners"),
      t("account.export.readme.portraits"),
      t("account.export.readme.reports")
    ].join("\n")
  }

  function worldImages({ id, banner_path: banner, characters }: AccountExportWorld) {
    return [
      ...(banner
        ? [{ path: accountBannerPath(id, banner), bucket: WORLD_BANNER_BUCKET, stored: banner }]
        : []),
      ...characters.flatMap(({ id: characterId, portrait_path: portrait }) =>
        portrait
          ? [
              {
                path: accountPortraitPath(characterId, portrait),
                bucket: CHARACTER_PORTRAIT_BUCKET,
                stored: portrait
              }
            ]
          : []
      )
    ]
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

        for (const { path, bucket, stored } of worldImages(world)) {
          try {
            files[path] = [await readImage(bucket, stored), { level: 0 }]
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
