import type { ModerationSummary } from "@@/models/Moderation"

export function useModerationSummary() {
  return useModerationFetch<ModerationSummary>("/api/admin/summary", {
    key: "moderation-summary",
    lazy: true
  })
}
