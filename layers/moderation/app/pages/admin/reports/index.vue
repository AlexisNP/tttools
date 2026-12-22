<script setup lang="ts">
import {
  REASON_GROUPS,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  type ReasonGroup,
  type ReportReason,
  type ReportTarget,
  type ReportedItemsPage
} from "@@/models/Moderation"
import type { ColumnFilterGroup } from "~/components/global/ColumnFilter.vue"
import { textLink } from "@/lib/interactive"
import { reportedItemKey, reportedItemLink } from "../../../utils/reportedItem"

definePageMeta({ layout: "moderation", middleware: ["moderator"] })

const STATUS_TABS = [...REPORT_STATUSES, "all"] as const
type StatusTab = (typeof STATUS_TABS)[number]

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { reasonsText, contextLine, since } = useModerationText()

function queryList<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  if (typeof value !== "string") return []
  return value.split(",").filter((item): item is T => (allowed as readonly string[]).includes(item))
}

function setQuery(changes: Record<string, string | undefined>) {
  router.replace({ query: { ...route.query, page: undefined, ...changes } })
}

const status = computed<StatusTab>({
  get: () => {
    const value = route.query.status
    return STATUS_TABS.find((tab) => tab === value) ?? "open"
  },
  set: (value) => setQuery({ status: value === "open" ? undefined : value })
})

const targets = computed<ReportTarget[]>({
  get: () => queryList(route.query.target, REPORT_TARGETS),
  set: (value) => setQuery({ target: value.join(",") || undefined })
})

const reasons = computed<ReportReason[]>({
  get: () => queryList(route.query.reason, REPORT_REASONS),
  set: (value) => setQuery({ reason: value.join(",") || undefined })
})

const filters = computed<string[]>({
  get: () => [...targets.value, ...reasons.value],
  set: (value) =>
    setQuery({
      target: queryList(value.join(","), REPORT_TARGETS).join(",") || undefined,
      reason: queryList(value.join(","), REPORT_REASONS).join(",") || undefined
    })
})

const page = computed<number>({
  get: () => {
    const value = Number(route.query.page)
    return Number.isInteger(value) && value > 0 ? value : 1
  },
  set: (value) => setQuery({ page: value > 1 ? String(value) : undefined })
})

const query = computed(() => ({
  status: status.value,
  target: targets.value.join(",") || undefined,
  reason: reasons.value.join(",") || undefined,
  page: page.value
}))

const { data } = await useModerationFetch<ReportedItemsPage>("/api/admin/reports", {
  key: "moderation-reports",
  query
})

const items = computed(() => data.value?.items ?? [])
const { isEmpty } = useModerationPaging(data, page)

const summary = computed(() => {
  if (!data.value) return ""
  const reportKey = status.value === "open" ? "openReportCount" : "reportCount"
  return t("admin.reports.summary", {
    reports: t(`admin.reports.${reportKey}`, data.value.reportCount),
    items: t("admin.reports.itemCount", data.value.total)
  })
})

const typeGroup = computed<ColumnFilterGroup>(() => ({
  key: "types",
  heading: t("admin.reports.types"),
  options: REPORT_TARGETS.map((target) => ({
    value: target,
    label: t(`admin.reports.typesPlural.${target}`)
  }))
}))

const reasonGroups = computed<ColumnFilterGroup[]>(() =>
  (Object.keys(REASON_GROUPS) as ReasonGroup[]).map((group) => ({
    key: group,
    heading: t(`report.groups.${group}`),
    options: REASON_GROUPS[group].map((reason) => ({
      value: reason,
      label: t(`report.reasons.${reason}`)
    }))
  }))
)
</script>

<template>
  <div class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ t("admin.sections.reports") }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-6">
      <ModerationPageHeader
        :title="t('admin.sections.reports')"
        :crumbs="[{ label: t('admin.sections.reports') }]"
      />

      <UiTabs v-model="status" class="grid gap-4">
        <div class="flex flex-wrap items-end gap-3 md:gap-4">
          <UiTabsList
            :aria-label="t('admin.reports.statusLabel')"
            class="grid w-full grid-cols-4 md:inline-flex md:w-auto"
          >
            <UiTabsTrigger
              v-for="tab in STATUS_TABS"
              :key="tab"
              :value="tab"
              class="px-1 md:px-3"
              :data-testid="`reports-status-${tab}`"
            >
              {{ t(`admin.reports.statuses.${tab}`) }}
            </UiTabsTrigger>
          </UiTabsList>

          <div class="flex w-full items-center justify-between gap-3 md:ml-auto md:w-auto">
            <p class="text-caption text-muted-foreground" data-testid="reports-summary">
              {{ summary }}
            </p>
            <ColumnFilter
              v-model="filters"
              class="md:hidden"
              variant="button"
              align="end"
              :label="t('admin.reports.filterAll')"
              :text="t('admin.reports.filter')"
              :placeholder="t('admin.reports.searchAll')"
              :empty="t('admin.reports.noMatch')"
              :groups="[typeGroup, ...reasonGroups]"
              data-testid="reports-filter"
            />
          </div>
        </div>

        <UiTabsContent v-for="tab in STATUS_TABS" :key="tab" :value="tab" class="mt-0">
          <div
            class="hidden overflow-x-auto rounded-lg border border-border bg-card md:block"
            data-testid="reports-table"
          >
            <table class="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
              <caption class="sr-only">
                {{
                  t("admin.reports.table")
                }}
              </caption>
              <thead class="text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" class="w-[34%] border-b border-border px-4 py-3 font-medium">
                    {{ t("admin.reports.columns.item") }}
                  </th>
                  <th scope="col" class="w-[14%] border-b border-border px-4 py-2 font-medium">
                    <span class="inline-flex items-center gap-1">
                      {{ t("admin.reports.columns.type") }}
                      <ColumnFilter
                        v-model="targets"
                        :label="t('admin.reports.filterType')"
                        :placeholder="t('admin.reports.searchType')"
                        :empty="t('admin.reports.noMatch')"
                        :groups="[typeGroup]"
                        data-testid="reports-filter-type"
                      />
                    </span>
                  </th>
                  <th scope="col" class="w-[24%] border-b border-border px-4 py-2 font-medium">
                    <span class="inline-flex items-center gap-1">
                      {{ t("admin.reports.columns.reasons") }}
                      <ColumnFilter
                        v-model="reasons"
                        :label="t('admin.reports.filterReason')"
                        :placeholder="t('admin.reports.searchReason')"
                        :empty="t('admin.reports.noMatch')"
                        :groups="reasonGroups"
                        data-testid="reports-filter-reason"
                      />
                    </span>
                  </th>
                  <th scope="col" class="w-[16%] border-b border-border px-4 py-3 font-medium">
                    {{ t("admin.reports.columns.waiting") }}
                  </th>
                  <th scope="col" class="w-[12%] border-b border-border px-4 py-3 font-medium">
                    {{ t("admin.reports.columns.status") }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="isEmpty">
                  <td colspan="5" class="px-4 py-6 text-muted-foreground">
                    {{ t("admin.reports.empty") }}
                  </td>
                </tr>
                <tr
                  v-for="item in items"
                  :key="reportedItemKey(item)"
                  class="align-top [&:not(:last-child)>*]:border-b [&>*]:border-border"
                  data-testid="reports-row"
                >
                  <th scope="row" class="px-4 py-3 text-left font-normal">
                    <div class="grid gap-0.5">
                      <NuxtLink
                        :to="reportedItemLink(item)"
                        :class="[textLink, 'w-fit font-medium wrap-anywhere']"
                      >
                        {{ item.title }}
                      </NuxtLink>
                      <span v-if="contextLine(item)" class="text-caption text-muted-foreground">
                        {{ contextLine(item) }}
                      </span>
                    </div>
                  </th>
                  <td class="px-4 py-3">{{ t(`admin.kinds.${item.target}`) }}</td>
                  <td class="px-4 py-3">{{ reasonsText(item.reasons) }}</td>
                  <td class="px-4 py-3">{{ since(item.waitingSince) }}</td>
                  <td class="px-4 py-3">
                    <UiBadge :variant="item.status === 'open' ? 'warning' : 'secondary'">
                      {{ t(`admin.reports.statuses.${item.status}`) }}
                    </UiBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p
            v-if="isEmpty"
            class="rounded-lg border border-border bg-card px-4 py-6 text-muted-foreground md:hidden"
          >
            {{ t("admin.reports.empty") }}
          </p>
          <ul v-else class="grid gap-2.5 md:hidden" data-testid="reports-cards">
            <li
              v-for="item in items"
              :key="reportedItemKey(item)"
              class="grid gap-1.5 rounded-lg border border-border bg-card px-4 py-3.5"
            >
              <div class="flex items-start justify-between gap-3">
                <NuxtLink
                  :to="reportedItemLink(item)"
                  :class="[textLink, 'min-w-0 font-medium wrap-anywhere']"
                >
                  {{ item.title }}
                </NuxtLink>
                <UiBadge
                  :variant="item.status === 'open' ? 'warning' : 'secondary'"
                  class="flex-none"
                >
                  {{ t(`admin.reports.statuses.${item.status}`) }}
                </UiBadge>
              </div>
              <span class="text-caption wrap-anywhere text-muted-foreground">
                {{ contextLine(item) || t(`admin.kinds.${item.target}`) }}
              </span>
              <span class="text-sm">
                {{ reasonsText(item.reasons) }} · {{ since(item.waitingSince) }}
              </span>
            </li>
          </ul>
        </UiTabsContent>
      </UiTabs>

      <ModerationPagination
        v-if="data"
        v-model:page="page"
        :total="data.total"
        :page-size="data.pageSize"
      />
    </div>
  </div>
</template>
