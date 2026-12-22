import {
  reportIssues,
  type ContentTarget,
  type Report,
  type ReportIssue,
  type ReportReason
} from "@@/models/Moderation"

export interface FormReport {
  reason: ReportReason | undefined
  details: string
}

export function toFormReport(): FormReport {
  return { reason: undefined, details: "" }
}

export function toReport(
  item: { target: ContentTarget; targetId: number },
  form: FormReport & { reason: ReportReason }
): Report {
  const details = form.details.trim()
  return {
    target: item.target,
    targetId: item.targetId,
    reason: form.reason,
    ...(details ? { details } : {})
  }
}

export function formReportIssues(form: FormReport): ReportIssue[] {
  return form.reason ? reportIssues({ reason: form.reason, details: form.details }) : []
}

export function isValidFormReport(form: FormReport): form is FormReport & { reason: ReportReason } {
  return !!form.reason && !formReportIssues(form).length
}
