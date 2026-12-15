import type { z } from "zod"

/** One problem with a request, in the shape of schema errors */
export interface RequestIssue {
  path: PropertyKey[]
  code: string
  message: string
}

/** The issues of a failed schema check, as `validationError` lists them */
export function schemaIssues(error: z.ZodError): RequestIssue[] {
  return error.issues.map(({ path, code, message }) => ({ path, code, message }))
}

/** A validation error (401, `data.errors[]` with `path` and `code`), like schema errors */
export function validationError(errors: RequestIssue[], message: string) {
  return createError({
    cause: "Utilisateur",
    fatal: false,
    statusCode: 401,
    statusMessage: "Validation Error",
    message,
    data: { errors }
  })
}

export function unknownError(message = "Une erreur inconnue est survenue.") {
  return createError({
    cause: "Serveur",
    status: 500,
    fatal: false,
    message
  })
}
