import type { RealtimeChannel } from "@supabase/supabase-js"

const LIVE_TABLES = ["content_reports", "moderation_actions", "worlds", "calendars"]
const GROUP_DELAY = 500
const GROUP_MAX_WAIT = 3000

export function useModerationLive() {
  const supabase = useSupabaseClient()
  const visibility = useDocumentVisibility()
  let channel: RealtimeChannel | null = null

  const reload = useDebounceFn(
    () => {
      if (channel && visibility.value === "visible") return refreshNuxtData()
    },
    GROUP_DELAY,
    { maxWait: GROUP_MAX_WAIT }
  )

  watch(visibility, (state) => {
    if (state === "visible") reload()
  })

  onMounted(() => {
    channel = supabase.channel(`moderation-${Date.now()}`)
    for (const table of LIVE_TABLES) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => reload())
    }
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") reload()
    })
  })

  onUnmounted(() => {
    if (channel) supabase.removeChannel(channel)
    channel = null
  })
}
