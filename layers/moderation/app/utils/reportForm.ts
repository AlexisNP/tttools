import {
  REASON_GROUPS,
  reportIssues,
  type ContentTarget,
  type ReasonGroup,
  type Report,
  type ReportIssue,
  type ReportReason
} from "@@/models/Moderation"

export type ReportSubject =
  { target: ContentTarget; targetId: number } | { target: "account"; accountId: string }

export interface FormReport {
  group: ReasonGroup | undefined
  reason: ReportReason | undefined
  details: string
}

export type FormReportIssue = ReportIssue | { code: "reason_required"; field: "reason" }

export function toFormReport(): FormReport {
  return { group: undefined, reason: undefined, details: "" }
}

export function withReasonGroup(form: FormReport, group: ReasonGroup): FormReport {
  if (group === form.group) return form
  const reasons = REASON_GROUPS[group]
  return { ...form, group, reason: reasons.length === 1 ? reasons[0] : undefined }
}

export function toReportSubject(item: ReportSubject): ReportSubject {
  return item.target === "account"
    ? { target: item.target, accountId: item.accountId }
    : { target: item.target, targetId: item.targetId }
}

export function toReport(item: ReportSubject, form: FormReport & { reason: ReportReason }): Report {
  const details = form.details.trim()
  return {
    ...toReportSubject(item),
    reason: form.reason,
    ...(details ? { details } : {})
  }
}

export function formReportIssues(form: FormReport): FormReportIssue[] {
  if (form.reason) return reportIssues({ reason: form.reason, details: form.details })
  return form.group ? [{ code: "reason_required", field: "reason" }] : []
}

export function isValidFormReport(form: FormReport): form is FormReport & { reason: ReportReason } {
  return !!form.reason && !formReportIssues(form).length
}
