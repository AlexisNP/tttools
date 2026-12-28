import {
  personName,
  type ModerationHistoryEntry,
  type ReasonCount,
  type ReportReason,
  type ReportTarget,
  type ReportedItem
} from "@@/models/Moderation"
import { dayOffset, formatBanEnd, formatTime, relativeTime } from "../utils/moderationTime"

export function useModerationText() {
  const { t, locale } = useI18n()

  function times(count: number): string {
    if (count === 1) return t("admin.times.once")
    if (count === 2) return t("admin.times.twice")
    return t("admin.times.many", { count })
  }

  function reasonText(reason: ReportReason, count = 1): string {
    const label = t(`report.reasons.${reason}`)
    return count > 1 ? t("admin.reasonTimes", { reason: label, times: times(count) }) : label
  }

  function reasonsText(reasons: ReasonCount[]): string {
    return reasons.map(({ reason, count }) => reasonText(reason, count)).join(" · ")
  }

  function itemName(target: ReportTarget, name: string | null | undefined): string {
    return name ? t(`admin.items.${target}`, { name }) : t(`admin.deletedItems.${target}`)
  }

  function contextLine(item: ReportedItem): string {
    if (item.deleted) return t("admin.context.deleted")
    if (item.account && item.account.username !== item.title) return item.account.username ?? ""
    if (item.target === "event" && item.calendar) {
      return t("admin.context.event", { calendar: item.calendar.name, world: item.world?.name })
    }
    if (item.target === "calendar" && item.world) {
      return t("admin.context.calendar", { world: item.world.name })
    }
    if (item.target === "character" && item.world) {
      return t("admin.context.character", { world: item.world.name })
    }
    return ""
  }

  function kindLine(item: ReportedItem): string {
    if (item.target === "event" && item.calendar) {
      return t("admin.overview.eventIn", { calendar: item.calendar.name })
    }
    if (item.target === "calendar" && item.world) {
      return t("admin.overview.calendarIn", { world: item.world.name })
    }
    if (item.target === "character" && item.world) {
      return t("admin.overview.characterIn", { world: item.world.name })
    }
    return t(`admin.kinds.${item.target}`)
  }

  function lastReported(item: ReportedItem): string {
    return t("admin.overview.reportedMeta", {
      times: times(item.reportCount),
      when: since(item.lastReportedAt)
    })
  }

  function entryName(entry: ModerationHistoryEntry): string | undefined {
    if (entry.target === "world") return entry.world?.name
    if (entry.target === "calendar") return entry.calendar?.name
    if (entry.target === "character") return entry.character?.name
    if (entry.target === "account") return personName(entry.owner) ?? undefined
    return entry.event?.title
  }

  function actionSentence(
    entry: Pick<
      ModerationHistoryEntry,
      "action" | "target" | "actor" | "banReasons" | "banExpiresAt" | "createdAt"
    >,
    name: string | null | undefined
  ): string {
    const params = {
      actor: entry.actor?.username || t("admin.history.someone"),
      item: itemName(entry.target, name),
      name
    }
    if (entry.action !== "ban") return t(`admin.history.${entry.action}`, params)

    const reasons = (entry.banReasons ?? []).map((reason) => t(`report.reasonsInline.${reason}`))
    return t(`admin.history.ban.${entry.banExpiresAt ? "until" : "definitive"}`, {
      ...params,
      date: formatBanEnd(
        { expiresAt: entry.banExpiresAt, createdAt: entry.createdAt },
        locale.value
      ),
      reasons: new Intl.ListFormat(locale.value, { type: "conjunction" }).format(reasons)
    })
  }

  function historySentence(entry: ModerationHistoryEntry): string {
    return actionSentence(entry, entryName(entry))
  }

  function since(iso: string): string {
    return relativeTime(iso, locale.value)
  }

  function when(iso: string): string {
    const offset = dayOffset(iso)
    if (offset) return t(`admin.time.${offset}`, { time: formatTime(iso, locale.value) })
    return formatDateTime(iso, locale.value)
  }

  return {
    times,
    reasonText,
    reasonsText,
    itemName,
    contextLine,
    kindLine,
    lastReported,
    actionSentence,
    historySentence,
    since,
    when
  }
}
