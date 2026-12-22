import { fetch } from "@nuxt/test-utils/e2e"
import type { TestUser } from "./supabase"

export async function call(user: TestUser | null, method: string, path: string, body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(user ? { cookie: user.cookie } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const text = await res.text()
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null }
}
