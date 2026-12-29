import type { H3Event } from "h3"
import { z } from "zod"

export const idParamsSchema = z.object({
  id: z.coerce.number().positive().int()
})

export function validParams<Schema extends z.ZodType>(
  event: H3Event,
  schema: Schema,
  message: string
): z.output<Schema> {
  const { success, data, error } = schema.safeParse(getRouterParams(event))
  if (!success) throw validationError(schemaIssues(error), message)
  return data
}
