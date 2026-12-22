import type {
  ModerationHistoryLine,
  ModerationRequest,
  OwnReport,
  Report,
  ContentTarget,
  ReviewRequest
} from "@@/models/Moderation"

export interface ReportItem {
  target: ContentTarget
  targetId: number
  name: string
  calendarName?: string
}

export function useModeration() {
  const reportItem = useState<ReportItem | null>("moderation-report-item", () => null)
  const reportOpen = useState<boolean>("moderation-report-open", () => false)

  function openReport(item: ReportItem) {
    reportItem.value = item
    reportOpen.value = true
  }

  function closeReport() {
    reportOpen.value = false
  }

  async function fetchOwnReport(item: Pick<ReportItem, "target" | "targetId">) {
    const { report } = await $fetch<{ report: OwnReport | null }>("/api/reports/mine", {
      query: { target: item.target, targetId: item.targetId }
    })
    return report
  }

  function sendReport(report: Report) {
    return $fetch("/api/reports/create", { method: "POST", body: report })
  }

  function moderate(request: ModerationRequest) {
    return $fetch<ModerationHistoryLine>("/api/admin/moderate", { method: "POST", body: request })
  }

  function requestReview(request: ReviewRequest) {
    return $fetch<ModerationHistoryLine>("/api/moderation/request-review", {
      method: "POST",
      body: request
    })
  }

  return {
    reportItem,
    reportOpen,
    openReport,
    closeReport,
    fetchOwnReport,
    sendReport,
    moderate,
    requestReview
  }
}
