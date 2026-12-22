<script setup lang="ts">
import type { ReportOnItem } from "@@/models/Moderation"

defineProps<{ reports: ReportOnItem[] }>()

const { t } = useI18n()
const { reasonText, when } = useModerationText()
</script>

<template>
  <ul class="rounded-lg border border-border bg-card" data-testid="report-list">
    <li
      v-for="report in reports"
      :key="report.id"
      class="grid gap-1 border-b border-border px-5 py-4 last:border-b-0 md:px-6"
      data-testid="report-entry"
    >
      <span class="flex flex-wrap items-center gap-2 font-medium">
        {{ reasonText(report.reason) }}
        <UiBadge v-if="report.status !== 'open'" variant="secondary">
          {{ t(`admin.reports.statuses.${report.status}`) }}
        </UiBadge>
      </span>
      <span v-if="report.details" class="max-w-prose whitespace-pre-line wrap-anywhere">
        {{ report.details }}
      </span>
      <span class="text-caption wrap-anywhere text-muted-foreground">
        {{
          t("admin.detail.by", {
            name: report.reporter?.username || t("admin.detail.unknownOwner"),
            date: when(report.createdAt)
          })
        }}
      </span>
    </li>
  </ul>
</template>
