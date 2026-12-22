<script setup lang="ts">
import { PhFlag } from "@phosphor-icons/vue"
import type { CalendarReview, ReasonCount } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"
import { bareDate } from "../../../utils/reportDetail"

definePageMeta({
  layout: "moderation",
  middleware: ["moderator"],
  validate: (route) => /^[1-9]\d*$/.test(String(route.params.id))
})

const { t, locale } = useI18n()
const route = useRoute()
const { times, since } = useModerationText()

const { data, refresh } = await useModerationFetch<CalendarReview>(
  () => `/api/admin/calendars/${route.params.id}`,
  { key: `moderation-calendar-${route.params.id}` }
)

if (!data.value?.calendar) {
  throw createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
}

const calendar = computed(() => data.value?.calendar ?? null)
const world = computed(() => calendar.value?.world ?? null)
const reports = computed(() => data.value?.openReports ?? null)
const sortedMonths = computed(() =>
  [...(calendar.value?.months ?? [])].sort((a, b) => a.position - b.position)
)

function reportedLine(kind: "world" | "calendar", reasons: ReasonCount[]) {
  const total = reasons.reduce((sum, { count }) => sum + count, 0)
  const labels = reasons.map(({ reason }) =>
    t(`report.reasons.${reason}`).toLocaleLowerCase(locale.value)
  )
  return t(`admin.calendar.reported.${kind}`, {
    times: times(total),
    reasons: new Intl.ListFormat(locale.value, { type: "conjunction" }).format(labels)
  })
}

const summary = computed(() => {
  const value = calendar.value
  if (!value) return ""
  const regular = sortedMonths.value.filter((month) => month.kind !== "extra").length
  const moons = value.moonNb[0]?.count ?? 0
  const parts = [
    t("admin.calendar.months", regular),
    ...(value.weekdays?.length
      ? [t("admin.calendar.weeks", { count: value.weekdays.length })]
      : []),
    ...(value.seasons?.length ? [t("admin.calendar.seasons", value.seasons.length)] : []),
    ...(moons ? [t("admin.calendar.moons", moons)] : []),
    ...(value.eras?.length ? [t("admin.calendar.eras", value.eras.length)] : [])
  ]
  const list = new Intl.ListFormat(locale.value, { type: "conjunction" }).format(parts)
  const first = `${list.charAt(0).toLocaleUpperCase(locale.value)}${list.slice(1)}.`
  return `${first} ${t("admin.calendar.today", { date: bareDate(value.today, sortedMonths.value) })}`
})

async function decided() {
  await Promise.all([refresh(), refreshNuxtData("moderation-summary")])
}
</script>

<template>
  <div v-if="calendar" class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ calendar.name }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-8">
      <ModerationPageHeader
        :title="calendar.name"
        :crumbs="[
          { label: t('admin.sections.validation'), to: '/admin/validation' },
          { label: calendar.name }
        ]"
        :sections="false"
      >
        <i18n-t
          keypath="admin.calendar.published"
          tag="p"
          scope="global"
          class="max-w-prose text-muted-foreground"
          data-testid="calendar-review-intro"
        >
          <template #when>{{ since(calendar.createdAt) }}</template>
          <template #owner>
            <ModerationOwnerLink :id="world?.gmId" :person="world?.owner" />
          </template>
        </i18n-t>
        <a href="#review" :class="[textLink, 'w-fit text-sm lg:hidden']">
          {{ t("admin.detail.goToReview") }}
        </a>
      </ModerationPageHeader>

      <div class="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <div class="grid min-w-0 gap-6">
          <section
            v-if="world"
            aria-labelledby="review-world"
            class="overflow-hidden rounded-lg border border-border bg-card"
            data-testid="calendar-review-world"
          >
            <WorldBanner v-if="world.bannerPath" :path="world.bannerPath" variant="card" />
            <div class="grid gap-2.5 px-5 pt-5 pb-6 md:px-6">
              <p class="text-caption text-muted-foreground">{{ t("admin.calendar.world") }}</p>
              <Heading id="review-world" level="h2">{{ world.name }}</Heading>
              <RichText
                v-if="world.description"
                class="content max-w-prose"
                :html="world.description"
              />
              <WarningNote v-if="reports?.world.length" data-testid="calendar-review-world-reports">
                <template #icon><PhFlag size="16" weight="bold" /></template>
                <p>
                  {{ reportedLine("world", reports.world) }}
                  <NuxtLink :to="`/admin/reports/world/${world.id}`" class="underline">
                    {{ t("admin.calendar.seeReports") }}
                  </NuxtLink>
                </p>
              </WarningNote>
            </div>
          </section>

          <section
            aria-labelledby="review-calendar"
            class="grid gap-2.5 rounded-lg border border-border bg-card px-5 pt-5 pb-6 md:px-6"
          >
            <Heading id="review-calendar" level="h2">{{ t("admin.calendar.theCalendar") }}</Heading>
            <p class="max-w-prose" data-testid="calendar-review-summary">{{ summary }}</p>
            <WarningNote
              v-if="reports?.calendar.length"
              data-testid="calendar-review-calendar-reports"
            >
              <template #icon><PhFlag size="16" weight="bold" /></template>
              <p>
                {{ reportedLine("calendar", reports.calendar) }}
                <NuxtLink :to="`/admin/reports/calendar/${calendar.id}`" class="underline">
                  {{ t("admin.calendar.seeReports") }}
                </NuxtLink>
              </p>
            </WarningNote>
            <WarningNote v-if="reports?.events" data-testid="calendar-review-event-reports">
              <template #icon><PhFlag size="16" weight="bold" /></template>
              <p>
                {{ t("admin.calendar.reported.events", reports.events) }}
                <NuxtLink to="/admin/reports?target=event" class="underline">
                  {{ t("admin.calendar.seeReports") }}
                </NuxtLink>
              </p>
            </WarningNote>
            <NuxtLink
              :to="`/calendars/${calendar.shortId}`"
              :class="[textLink, 'w-fit text-sm']"
              data-testid="calendar-review-open"
            >
              {{ t("admin.calendar.open") }}
            </NuxtLink>
          </section>

          <section aria-labelledby="review-events" class="grid gap-3">
            <Heading id="review-events" level="h2">{{ t("admin.calendar.events") }}</Heading>
            <p v-if="!data?.events.length" class="text-muted-foreground">
              {{ t("admin.calendar.noEvents") }}
            </p>
            <ul v-else class="grid gap-2 sm:grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]">
              <li
                v-for="event in data?.events"
                :key="event.id"
                class="grid gap-1.5 rounded-lg border border-border bg-card px-3.5 py-3"
                data-testid="calendar-review-event"
              >
                <span
                  :class="[
                    'card-color w-fit rounded-sm border px-2 py-0.5 text-xs font-medium',
                    `element-${event.category?.color ?? 'white'}`
                  ]"
                >
                  {{ event.title }}
                </span>
                <span class="text-caption text-muted-foreground">
                  {{ bareDate(event.startDate, sortedMonths) }}
                </span>
              </li>
            </ul>
          </section>
        </div>

        <ModerationCalendarReviewPanel
          :calendar
          :last-decision="data?.lastDecision ?? null"
          @done="decided"
        />
      </div>
    </div>
  </div>
</template>
