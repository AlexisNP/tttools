import type { H3Event } from "h3"
import type { z } from "zod"

export async function validBody<Schema extends z.ZodType>(
  event: H3Event,
  schema: Schema
): Promise<z.output<Schema>> {
  const { success, data, error } = await readValidatedBody(event, (body) => schema.safeParse(body))
  if (!success) throw invalidBodyError(error)
  return data
}
