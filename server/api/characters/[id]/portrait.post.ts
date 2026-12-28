import { randomUUID } from "node:crypto"
import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import {
  CHARACTER_PORTRAIT_BUCKET,
  CHARACTER_PORTRAIT_TYPES,
  characterPortraitIssues,
  isCharacterPortraitType
} from "@@/models/Characters"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du personnage est manquant ou mal renseigné."
    )
  }

  const parts = await readMultipartFormData(event)
  const file = parts?.find((part) => part.name === "portrait")
  const type = file?.type ?? ""
  const issues = characterPortraitIssues(file ? { type, size: file.data.length } : null)
  if (issues.length || !file || !isCharacterPortraitType(type)) throw portraitIssuesError(issues)

  const bucket = client.storage.from(CHARACTER_PORTRAIT_BUCKET)
  const path = `${params.id}/${randomUUID()}.${CHARACTER_PORTRAIT_TYPES[type]}`

  const { error: uploadError } = await bucket.upload(path, file.data, {
    contentType: type,
    upsert: false
  })
  if (uploadError) throw unknownError()

  const { error } = await client
    .from("characters")
    .update({ portrait_path: path } as never)
    .eq("id", params.id)
    .select("id")
    .single()

  if (error) {
    await bucket.remove([path])
    throw unknownError()
  }

  await removeCharacterPortraits(client, params.id, path)

  return { portraitPath: path }
})
