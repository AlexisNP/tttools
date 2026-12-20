<script setup lang="ts">
import type { ReviewRequestItem, ValidationQueue, WaitingCalendar } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"

definePageMeta({ layout: "moderation", middleware: ["moderator"] })

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { times, since, when } = useModerationText()

const page = computed<number>({
  get: () => {
    const value = Number(route.query.page)
    return Number.isInteger(value) && value > 0 ? value : 1
  },
  set: (value) =>
    router.replace({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
})

const { data } = await useFetch<ValidationQueue>("/api/admin/validation", {
  key: "moderation-validation",
  query: computed(() => ({ page: page.value }))
})

const requests = computed(() => data.value?.requests ?? [])
const waiting = computed(() => data.value?.waiting.items ?? [])

function requestLink(item: ReviewRequestItem) {
  return item.target === "calendar"
    ? `/admin/calendars/${item.targetId}`
    : `/admin/reports/${item.target}/${item.targetId}`
}

function requestContext(item: ReviewRequestItem) {
  if (item.target === "event" && item.calendar) {
    return t("admin.validation.context.event", { calendar: item.calendar.name })
  }
  if (item.target === "calendar" && item.world) {
    return t("admin.validation.context.calendar", { world: item.world.name })
  }
  return t(`admin.kinds.${item.target}`)
}

function decisionLine(item: ReviewRequestItem) {
  const hidden = Boolean(item.moderation.hiddenAt)
  const at = item.moderation.hiddenAt ?? item.moderation.reviewedAt
  const date = at ? formatDateTime(at, locale.value) : ""
  const kind = hidden ? "hidden" : "rejected"
  return item.decidedBy
    ? t(`admin.validation.${kind}By`, { name: item.decidedBy, date })
    : t(`admin.validation.${kind}On`, { date })
}

function notes(calendar: WaitingCalendar) {
  const { world, calendar: own, events } = calendar.openReports
  const reported = [
    ...(world ? [t("admin.validation.notes.world", { times: times(world) })] : []),
    ...(own ? [t("admin.validation.notes.calendar", { times: times(own) })] : []),
    ...(events ? [t("admin.validation.notes.events", events)] : [])
  ]
  return {
    reported,
    edited: calendar.reviewStatus === "approved" && calendar.editedSinceReview
  }
}
</script>

<template>
  <div class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ t("admin.sections.validation") }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-8">
      <ModerationPageHeader
        :title="t('admin.sections.validation')"
        :crumbs="[{ label: t('admin.sections.validation') }]"
      >
        <template #after>
          <p class="max-w-prose text-muted-foreground">{{ t("admin.validation.intro") }}</p>
        </template>
      </ModerationPageHeader>

      <section aria-labelledby="review-requests" class="grid gap-3">
        <Heading id="review-requests" level="h2">
          {{ t("admin.validation.requests", { count: requests.length }) }}
        </Heading>
        <p
          v-if="!requests.length"
          class="rounded-lg border border-border bg-card px-5 py-4 text-muted-foreground"
        >
          {{ t("admin.validation.noRequests") }}
        </p>
        <ModerationTable
          v-else
          :caption="t('admin.validation.requests', { count: requests.length })"
        >
          <template #head>
            <th scope="col" class="w-[30%]">{{ t("admin.validation.requestColumns.item") }}</th>
            <th scope="col" class="w-[40%]">{{ t("admin.validation.requestColumns.why") }}</th>
            <th scope="col" class="w-[30%]">{{ t("admin.validation.requestColumns.request") }}</th>
          </template>
          <tr
            v-for="item in requests"
            :key="`${item.target}-${item.targetId}`"
            data-testid="validation-request"
          >
            <th scope="row">
              <div class="grid gap-0.5">
                <NuxtLink :to="requestLink(item)" :class="[textLink, 'w-fit font-medium']">
                  {{ item.title }}
                </NuxtLink>
                <span class="text-caption text-muted-foreground">{{ requestContext(item) }}</span>
              </div>
            </th>
            <td>
              <RichText
                v-if="item.moderation.note"
                class="content text-sm"
                :html="item.moderation.note"
              />
              <p class="text-caption text-muted-foreground">{{ decisionLine(item) }}</p>
            </td>
            <td>
              <div class="grid gap-0.5">
                <span>{{
                  item.moderation.reviewRequestedAt && when(item.moderation.reviewRequestedAt)
                }}</span>
                <span v-if="item.editedSinceDecision" class="text-caption text-muted-foreground">
                  {{ t("admin.validation.edited") }}
                </span>
              </div>
            </td>
          </tr>
        </ModerationTable>
      </section>

      <section aria-labelledby="waiting-review" class="grid gap-3">
        <Heading id="waiting-review" level="h2">
          {{ t("admin.validation.waiting", { count: data?.waiting.total ?? 0 }) }}
        </Heading>
        <p
          v-if="!waiting.length"
          class="rounded-lg border border-border bg-card px-5 py-4 text-muted-foreground"
        >
          {{ t("admin.validation.noWaiting") }}
        </p>
        <ModerationTable
          v-else
          :caption="t('admin.validation.waiting', { count: data?.waiting.total ?? 0 })"
        >
          <template #head>
            <th scope="col" class="w-[30%]">
              {{ t("admin.validation.waitingColumns.calendar") }}
            </th>
            <th scope="col" class="w-[26%]">{{ t("admin.validation.waitingColumns.world") }}</th>
            <th scope="col" class="w-[16%]">
              {{ t("admin.validation.waitingColumns.published") }}
            </th>
            <th scope="col" class="w-[12%]">{{ t("admin.validation.waitingColumns.events") }}</th>
            <th scope="col" class="w-[16%]">{{ t("admin.validation.waitingColumns.notes") }}</th>
          </template>
          <tr v-for="calendar in waiting" :key="calendar.id" data-testid="validation-waiting">
            <th scope="row">
              <NuxtLink :to="`/admin/calendars/${calendar.id}`" :class="[textLink, 'font-medium']">
                {{ calendar.name }}
              </NuxtLink>
            </th>
            <td>
              {{
                t("admin.validation.worldBy", {
                  world: calendar.world.name,
                  owner: calendar.world.owner?.username || t("admin.detail.unknownOwner")
                })
              }}
            </td>
            <td>{{ since(calendar.createdAt) }}</td>
            <td class="tabular-nums">{{ calendar.eventNb }}</td>
            <td>
              <ul class="grid gap-0.5">
                <li
                  v-for="line in notes(calendar).reported"
                  :key="line"
                  class="font-medium text-warning-foreground"
                >
                  {{ line }}
                </li>
                <li v-if="notes(calendar).edited">{{ t("admin.validation.notes.edited") }}</li>
              </ul>
            </td>
          </tr>
        </ModerationTable>
        <ModerationPagination
          v-if="data"
          v-model:page="page"
          :total="data.waiting.total"
          :page-size="data.waiting.pageSize"
        />
      </section>
    </div>
  </div>
</template>
