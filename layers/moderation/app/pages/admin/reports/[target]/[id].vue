<script setup lang="ts">
import { CONTENT_TARGETS, type ReportDetail, type ContentTarget } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"
import {
  detailCalendar,
  detailName,
  detailWorld,
  firstReport
} from "../../../../utils/reportDetail"

definePageMeta({
  layout: "moderation",
  middleware: ["moderator"],
  validate: (route) =>
    (CONTENT_TARGETS as readonly string[]).includes(String(route.params.target)) &&
    /^[1-9]\d*$/.test(String(route.params.id))
})

const { t } = useI18n()
const route = useRoute()
const { times, reasonText, actionSentence, itemName, since, when } = useModerationText()

const target = computed(() => String(route.params.target) as ContentTarget)

const { data: detail, refresh } = await useModerationFetch<ReportDetail>(
  () => `/api/admin/reports/${route.params.target}/${route.params.id}`,
  { key: `moderation-report-${route.params.target}-${route.params.id}` }
)

if (!detail.value || (!detail.value.item && !detail.value.reports.length)) {
  throw createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
}

const name = computed(() => (detail.value ? detailName(detail.value) : undefined))
const title = computed(() => name.value ?? itemName(target.value, null))
const world = computed(() => (detail.value ? detailWorld(detail.value) : null))
const calendar = computed(() => (detail.value ? detailCalendar(detail.value) : null))
const first = computed(() => (detail.value ? firstReport(detail.value) : undefined))
const owner = computed(() => world.value?.owner?.username || t("admin.detail.unknownOwner"))

const reportedLine = computed(() =>
  first.value && detail.value
    ? t("admin.detail.reportedSince", {
        times: times(detail.value.reports.length),
        when: since(first.value.createdAt)
      })
    : ""
)

async function decided() {
  await Promise.all([refresh(), refreshNuxtData("moderation-summary")])
}
</script>

<template>
  <div v-if="detail" class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ title }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-8">
      <ModerationPageHeader
        :title
        :crumbs="[{ label: t('admin.sections.reports'), to: '/admin/reports' }, { label: title }]"
        :sections="false"
      >
        <p class="max-w-prose text-muted-foreground" data-testid="report-intro">
          <i18n-t
            v-if="detail.item && detail.target === 'event'"
            keypath="admin.detail.intro.event"
            scope="global"
          >
            <template #calendar>
              <NuxtLink v-if="calendar" :to="`/calendars/${calendar.shortId}`" :class="textLink">{{
                calendar.name
              }}</NuxtLink>
            </template>
            <template #world>{{ world?.name }}</template>
            <template #owner>{{ owner }}</template>
          </i18n-t>
          <i18n-t
            v-else-if="detail.item && detail.target === 'calendar'"
            keypath="admin.detail.intro.calendar"
            scope="global"
          >
            <template #world>{{ world?.name }}</template>
            <template #owner>{{ owner }}</template>
          </i18n-t>
          <template v-else-if="detail.item">
            {{ t("admin.detail.intro.world", { owner }) }}
          </template>
          {{ reportedLine }}
        </p>
        <a href="#review" :class="[textLink, 'w-fit text-sm lg:hidden']" data-testid="go-to-review">
          {{ t("admin.detail.goToReview") }}
        </a>
      </ModerationPageHeader>

      <div class="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <div class="grid min-w-0 gap-8">
          <ModerationReportedContent :detail />

          <section aria-labelledby="report-list" class="grid gap-3">
            <Heading id="report-list" level="h2">
              {{ t("admin.detail.reports", { count: detail.reports.length }) }}
            </Heading>
            <ul class="rounded-lg border border-border bg-card" data-testid="report-list">
              <li
                v-for="report in detail.reports"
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
                <span v-if="report.details" class="max-w-prose whitespace-pre-line">
                  {{ report.details }}
                </span>
                <span class="text-caption text-muted-foreground">
                  {{
                    t("admin.detail.by", {
                      name: report.reporter?.username || t("admin.detail.unknownOwner"),
                      date: when(report.createdAt)
                    })
                  }}
                </span>
              </li>
            </ul>
          </section>

          <section aria-labelledby="item-history" class="grid gap-2">
            <Heading id="item-history" level="h2">{{ t("admin.detail.history") }}</Heading>
            <p v-if="!detail.history.length" class="text-muted-foreground">
              {{ t(`admin.detail.noHistory.${detail.target}`) }}
            </p>
            <ul v-else class="grid gap-4" data-testid="item-history">
              <li v-for="entry in detail.history" :key="entry.id" class="grid gap-1">
                <span class="text-caption text-muted-foreground">{{ when(entry.createdAt) }}</span>
                <span>{{ actionSentence(entry, name) }}</span>
                <RichText
                  v-if="entry.note"
                  class="content max-w-prose border-l-2 border-border pl-3 text-sm"
                  :html="entry.note"
                />
              </li>
            </ul>
          </section>
        </div>

        <ModerationReviewPanel :detail @done="decided" />
      </div>
    </div>
  </div>
</template>
