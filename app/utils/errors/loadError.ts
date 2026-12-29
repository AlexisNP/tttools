import type { NuxtError } from "#app"

export function throwLoadError(error: NuxtError<unknown> | undefined, statusMessage: string) {
  if (!error || error.statusCode === 400) return
  throw createError({ statusCode: 500, statusMessage, fatal: true })
}
