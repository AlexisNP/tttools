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
const { times, actionSentence, itemName, since, when } = useModerationText()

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
            <template #owner>
              <ModerationOwnerLink :id="world?.gmId" :person="world?.owner" />
            </template>
          </i18n-t>
          <i18n-t
            v-else-if="detail.item && detail.target === 'calendar'"
            keypath="admin.detail.intro.calendar"
            scope="global"
          >
            <template #world>{{ world?.name }}</template>
            <template #owner>
              <ModerationOwnerLink :id="world?.gmId" :person="world?.owner" />
            </template>
          </i18n-t>
          <i18n-t
            v-else-if="detail.item && detail.target === 'character'"
            keypath="admin.detail.intro.character"
            scope="global"
          >
            <template #world>{{ world?.name }}</template>
            <template #owner>
              <ModerationOwnerLink :id="world?.gmId" :person="world?.owner" />
            </template>
          </i18n-t>
          <i18n-t v-else-if="detail.item" keypath="admin.detail.intro.world" scope="global">
            <template #owner>
              <ModerationOwnerLink :id="world?.gmId" :person="world?.owner" />
            </template>
          </i18n-t>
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
            <p v-if="!detail.reports.length" class="text-muted-foreground">
              {{ t("admin.reports.empty") }}
            </p>
            <ModerationReportEntries v-else :reports="detail.reports" />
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
                <ModerationHistoryNote :entry />
              </li>
            </ul>
          </section>
        </div>

        <ModerationReviewPanel :detail @done="decided" />
      </div>
    </div>
  </div>
</template>
