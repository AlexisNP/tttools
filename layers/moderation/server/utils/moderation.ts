import type { H3Event } from "h3"
import type { PostgrestError } from "@supabase/supabase-js"
import { z } from "zod"
import { serverSupabaseUser } from "#supabase/server"
import { canAnnounce } from "@@/models/Announcement"
import { canModerate, type AdminPage } from "@@/models/Moderation"

export const ADMIN_PAGE_SIZE = 20
const ROWS_PER_REQUEST = 1000

export async function requireModerator(event: H3Event) {
  const user = await serverSupabaseUser(event)
  if (!user || !canModerate(user.user_role as string | undefined)) throw forbiddenError()
  return user
}

export async function requireAnnouncer(event: H3Event) {
  const user = await requireModerator(event)
  if (!canAnnounce(user.user_role as string | undefined)) throw forbiddenError()
  return user
}

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1)
})

export function pageRange(page: number): [number, number] {
  const from = (page - 1) * ADMIN_PAGE_SIZE
  return [from, from + ADMIN_PAGE_SIZE - 1]
}

export function paginate<T>(items: T[], page: number) {
  const [from, to] = pageRange(page)
  return { items: items.slice(from, to + 1), total: items.length, page, pageSize: ADMIN_PAGE_SIZE }
}

export async function fetchPage<T>(
  page: number,
  query: (
    from: number,
    to: number
  ) => PromiseLike<{
    data: T[] | null
    count: number | null
    error: PostgrestError | null
    status: number
  }>
): Promise<AdminPage<T>> {
  const asked = await query(...pageRange(page))
  const isPastTheEnd = asked.status === 416
  const { data, count, error } = isPastTheEnd ? await query(0, 0) : asked
  if (error) throw unknownError()
  return {
    items: isPastTheEnd ? [] : (data ?? []),
    total: count ?? 0,
    page,
    pageSize: ADMIN_PAGE_SIZE
  }
}

export function commaList<T extends string>(values: readonly [T, ...T[]]) {
  return z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean) : []))
    .pipe(z.array(z.enum(values)))
}

export async function fetchAll<T>(
  query: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>
): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await query(rows.length, rows.length + ROWS_PER_REQUEST - 1)
    if (error) throw unknownError()
    if (!data?.length) return rows
    rows.push(...data)
    if (data.length < ROWS_PER_REQUEST) return rows
  }
}
