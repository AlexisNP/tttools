import type { ReportedItem } from "@@/models/Moderation"

type ItemRef = Pick<ReportedItem, "target" | "targetId" | "account">

export function reportedItemKey({ target, targetId, account }: ItemRef): string {
  return `${target}-${targetId ?? account?.id}`
}

export function reportedItemLink({ target, targetId, account }: ItemRef): string {
  return target === "account"
    ? `/admin/accounts/${account?.id}`
    : `/admin/reports/${target}/${targetId}`
}
