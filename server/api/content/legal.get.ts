import { z } from "zod"
// Explicit import: the typecheck otherwise resolves the auto-imported name to the
// app-side queryCollection(collection), which has a different signature
import { queryCollection } from "@nuxt/content/nitro"

const querySchema = z.object({
  locale: z.enum(["en", "fr"])
})

// Queried on the server so the browser never has to download Nuxt Content's
// in-browser SQLite (wasm + worker, ~1 MB) on client-side navigation to /about
export default defineEventHandler(async (event) => {
  const { locale } = await getValidatedQuery(event, querySchema.parse)

  return queryCollection(event, "sections").path(`/sections/${locale}/legal`).first()
})
