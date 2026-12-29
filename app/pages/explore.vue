<script lang="ts" setup>
import type { Calendar } from "@@/models/CalendarConfig"

const { t } = useI18n()
const { siteUrl } = useRuntimeConfig().public

// const { data: availableCalendars, status: calendarStatus } = useLazyFetch<{ data: Calendar[] }>("/api/calendars/query", { key: "explore-calendars", query: { full: true } })
const { data: calendars, status } = useLazyAsyncData<{ data: Calendar[] }>(
  "explore-calendars",
  () => {
    // No `full`: preview cards don't need every event and category of every calendar
    return $fetch("/api/calendars/query", { query: { listed: true } })
  }
)

useIndexable(() => "/explore")
useStructuredData(() =>
  exploreNodes(t("pages.explore.title"), calendars.value?.data ?? [], siteUrl)
)
</script>

<template>
  <div class="px-4 py-8 md:px-14">
    <Head>
      <Title>{{ $t("pages.explore.title") }}</Title>
    </Head>

    <Spacing size="lg">
      <SceneBand drawing="explore">
        <Heading level="h1">
          {{ $t("pages.explore.title") }}
        </Heading>
        <p class="text-muted-foreground">{{ $t("pages.explore.intro") }}</p>
      </SceneBand>

      <Spacing size="lg" class="pt-4">
        <Heading level="h2">
          {{ $t("entity.calendar.namePublicPlural") }}
        </Heading>

        <div
          v-if="status === 'pending'"
          class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2"
        >
          <LazyCardLoading />
        </div>

        <CardError v-else-if="status === 'error'" class="max-w-xl" />

        <CardEmpty v-else-if="status === 'success' && !calendars?.data?.length" class="max-w-xl">
          <p>{{ $t("pages.explore.empty") }}</p>
          <UserDashboardLink />
        </CardEmpty>

        <template v-else-if="status === 'success' && calendars?.data">
          <ul class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
            <li v-for="calendar in calendars.data" :key="calendar.shortId">
              <LazyCalendarPreviewCard
                :calendar="calendar"
                :gm-id="calendar.world?.gmId"
                :author="
                  calendar.world?.gmId
                    ? { id: calendar.world.gmId, name: calendar.world.authorName }
                    : undefined
                "
                :scene="calendar.world?.scene"
              />
            </li>
          </ul>
        </template>
      </Spacing>
    </Spacing>
  </div>
</template>
