import type { APIError, ValidationError } from "@@/models/Errors"

const REFUSAL_STATUSES = [401, 403]

export function errorIssues(error: unknown): ValidationError[] {
  const body = (error as { data?: APIError } | null)?.data
  return body && REFUSAL_STATUSES.includes(body.statusCode) ? (body.data?.errors ?? []) : []
}

export function isLimitReached(error: unknown): boolean {
  return errorIssues(error).some(({ code }) => code === "too_many_rows")
}
