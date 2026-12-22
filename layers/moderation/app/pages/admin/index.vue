<script setup lang="ts">
import type {
  AdminPage,
  ModerationHistoryEntry,
  ReportedItem,
  ReportedItemsPage
} from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"

definePageMeta({ layout: "moderation", middleware: ["moderator"] })

const { t } = useI18n()
const { times, reasonsText, historySentence, since, when } = useModerationText()

const [{ data: reports }, { data: history }] = await Promise.all([
  useModerationFetch<ReportedItemsPage>("/api/admin/reports", {
    key: "moderation-overview-reports",
    query: { status: "open" }
  }),
  useModerationFetch<AdminPage<ModerationHistoryEntry>>("/api/admin/history", {
    key: "moderation-overview-history"
  })
])

const oldestReports = computed(() => reports.value?.items.slice(0, 3) ?? [])
const latestActions = computed(() => history.value?.items.slice(0, 4) ?? [])

function kindLine(item: ReportedItem): string {
  if (item.target === "event" && item.calendar) {
    return t("admin.overview.eventIn", { calendar: item.calendar.name })
  }
  if (item.target === "calendar" && item.world) {
    return t("admin.overview.calendarIn", { world: item.world.name })
  }
  return t(`admin.kinds.${item.target}`)
}

function metaLine(item: ReportedItem): string {
  const reported = t("admin.overview.reportedMeta", {
    times: times(item.reportCount),
    when: since(item.lastReportedAt)
  })
  return `${reported} ${reasonsText(item.reasons)}`
}
</script>

<template>
  <div class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-8">
      <ModerationPageHeader :title="t('admin.title')" />

      <div class="grid items-start gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="overview-reports"
          class="overflow-hidden rounded-lg border border-border bg-card"
          data-testid="overview-reports"
        >
          <div class="flex items-baseline justify-between gap-4 px-6 pt-5 pb-3">
            <Heading id="overview-reports" level="h2">{{ t("admin.overview.reports") }}</Heading>
            <NuxtLink to="/admin/reports" :class="[textLink, 'text-caption']">
              {{ t("admin.overview.allReports") }}
            </NuxtLink>
          </div>
          <p
            v-if="!oldestReports.length"
            class="border-t border-border px-6 py-4 text-muted-foreground"
          >
            {{ t("admin.overview.noReports") }}
          </p>
          <ul v-else>
            <li
              v-for="item in oldestReports"
              :key="`${item.target}-${item.targetId}`"
              class="border-t border-border"
            >
              <NuxtLink
                :to="`/admin/reports/${item.target}/${item.targetId}`"
                class="grid gap-0.5 px-6 py-3.5 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden"
                data-testid="overview-report"
              >
                <span class="flex flex-wrap items-baseline gap-x-2">
                  <span class="font-medium">{{ item.title }}</span>
                  <span class="text-xs text-muted-foreground">{{ kindLine(item) }}</span>
                </span>
                <span class="text-caption text-muted-foreground">{{ metaLine(item) }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <section
          aria-labelledby="overview-history"
          class="overflow-hidden rounded-lg border border-border bg-card"
          data-testid="overview-history"
        >
          <div class="flex items-baseline justify-between gap-4 px-6 pt-5 pb-3">
            <Heading id="overview-history" level="h2">{{ t("admin.overview.latest") }}</Heading>
            <NuxtLink to="/admin/history" :class="[textLink, 'text-caption']">
              {{ t("admin.overview.fullHistory") }}
            </NuxtLink>
          </div>
          <p
            v-if="!latestActions.length"
            class="border-t border-border px-6 py-4 text-muted-foreground"
          >
            {{ t("admin.overview.noActions") }}
          </p>
          <ul v-else>
            <li
              v-for="entry in latestActions"
              :key="entry.id"
              class="grid gap-0.5 border-t border-border px-6 py-3.5"
              data-testid="overview-action"
            >
              <span class="text-sm">{{ historySentence(entry) }}</span>
              <span class="text-caption text-muted-foreground">{{ when(entry.createdAt) }}</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>
