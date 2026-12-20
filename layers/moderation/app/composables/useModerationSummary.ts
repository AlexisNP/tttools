import type { ModerationSummary } from "@@/models/Moderation"

export function useModerationSummary() {
  return useFetch<ModerationSummary>("/api/admin/summary", {
    key: "moderation-summary",
    lazy: true
  })
}
