import type { Zippable } from "fflate"
import type { AccountExport } from "@@/models/Account"
import { WORLD_BANNER_BUCKET } from "@@/models/World"

export function useAccountExport() {
  const { t, locale } = useI18n()
  const supabase = useSupabaseClient()
  const exporting = ref(false)

  function readme(now: Date): string {
    return [
      t("account.export.readme.title", { date: formatDateTime(now.toISOString(), locale.value) }),
      t("account.export.readme.data"),
      t("account.export.readme.calendars"),
      t("account.export.readme.banners"),
      t("account.export.readme.reports")
    ].join("\n")
  }

  async function bannerImage(path: string): Promise<Uint8Array> {
    const { publicUrl } = supabase.storage.from(WORLD_BANNER_BUCKET).getPublicUrl(path).data
    const response = await fetch(publicUrl)
    if (!response.ok) throw new Error(`Banner ${path} could not be read`)
    return new Uint8Array(await response.arrayBuffer())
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

        if (!world.banner_path) continue
        const bannerPath = accountBannerPath(world.id, world.banner_path)
        try {
          files[bannerPath] = [await bannerImage(world.banner_path), { level: 0 }]
        } catch {
          skipped.push(bannerPath)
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
