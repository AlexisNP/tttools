import type { H3Event } from "h3"
import { createClient } from "@supabase/supabase-js"

export function visitorSupabaseClient(event: H3Event) {
  const { url, key } = useRuntimeConfig(event).public.supabase
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
