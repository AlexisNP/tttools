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

export function fieldIssuesError<Code extends string>(
  issues: { code: Code; field: string }[],
  messages: Record<Code, string>,
  message: string
) {
  return validationError(
    issues.map(({ code, field }) => ({ path: [field], code, message: messages[code] })),
    message
  )
}

export function issuesByCode(
  path: string | string[],
  messages: Record<string, string>
): Record<string, RequestIssue> {
  return Object.fromEntries(
    Object.entries(messages).map(([code, message]) => [
      code,
      { path: [path].flat(), code, message }
    ])
  )
}

export function knownIssueError(issue: RequestIssue | undefined, message: string) {
  return issue ? validationError([issue], message) : unknownError()
}

/** The validation error of a request body that does not match its schema */
export function invalidBodyError(error: z.ZodError) {
  return validationError(
    schemaIssues(error),
    "Le schéma de la requête n'est pas complet ou mal renseigné."
  )
}

export function forbiddenError(
  message = "Vous n'avez pas accès à cette page.",
  errors?: RequestIssue[]
) {
  return createError({
    cause: "Utilisateur",
    fatal: false,
    statusCode: 403,
    statusMessage: "Forbidden",
    message,
    ...(errors && { data: { errors } })
  })
}

const TOO_MANY_ROWS = "Vous avez atteint le nombre maximal d'éléments."

export function writeError(error: unknown, message?: string) {
  return (error as { message?: string } | null)?.message === "too_many_rows"
    ? validationError([{ path: [], code: "too_many_rows", message: TOO_MANY_ROWS }], TOO_MANY_ROWS)
    : unknownError(message)
}

export function unknownError(message = "Une erreur inconnue est survenue.") {
  return createError({
    cause: "Serveur",
    status: 500,
    fatal: false,
    message
  })
}
