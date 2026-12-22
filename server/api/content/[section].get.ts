import { z } from "zod"
// Explicit import: the typecheck otherwise resolves the auto-imported name to the
// app-side queryCollection(collection), which has a different signature
import { queryCollection } from "@nuxt/content/nitro"

const paramsSchema = z.object({
  section: z.enum(["legal", "privacy", "rules"])
})

const querySchema = z.object({
  locale: z.enum(["en", "fr"])
})

// Queried on the server so the browser never has to download Nuxt Content's
// in-browser SQLite (wasm + worker, ~1 MB) on client-side navigation to these pages
export default defineEventHandler(async (event) => {
  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  if (paramsError) {
    throw validationError(schemaIssues(paramsError), "Cette page de texte n'existe pas.")
  }

  const { locale } = await getValidatedQuery(event, querySchema.parse)

  return queryCollection(event, "sections").path(`/sections/${locale}/${params.section}`).first()
})
