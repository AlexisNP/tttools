<script setup lang="ts">
import { personName, type AccountDetail, type AccountWorld } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"
import { isUuid } from "~/utils/text/regex"
import { formatBanEnd } from "../../../utils/moderationTime"
import { reportedItemKey, reportedItemLink } from "../../../utils/reportedItem"

definePageMeta({
  layout: "moderation",
  middleware: ["moderator"],
  validate: (route) => isUuid(String(route.params.id))
})

const { t, locale } = useI18n()
const route = useRoute()
const { reasonsText, kindLine, lastReported, itemName, historySentence, when } = useModerationText()

const { data: detail, refresh } = await useModerationFetch<AccountDetail>(
  () => `/api/admin/accounts/${route.params.id}`,
  { key: `moderation-account-${route.params.id}` }
)

if (!detail.value) {
  throw createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
}

const account = computed(() => detail.value?.account)
const title = computed(() => personName(account.value) ?? itemName("account", null))
const intro = computed(() => {
  const ban = account.value?.ban
  const status = ban
    ? t(`admin.account.status.${ban.expiresAt ? "until" : "definitive"}`, {
        date: formatBanEnd(ban, locale.value)
      })
    : t("admin.account.status.free")
  return account.value?.profile?.name && account.value.username
    ? `${account.value.username}. ${status}`
    : status
})

function canOpenMaps({ state, moderation }: AccountWorld) {
  return state === "published" && !moderation?.hiddenAt && !account.value?.ban
}

async function decided() {
  await Promise.all([refresh(), refreshNuxtData("moderation-summary")])
}
</script>

<template>
  <div v-if="detail && account" class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ title }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-8">
      <ModerationPageHeader
        :title
        :crumbs="[{ label: t('admin.sections.accounts'), to: '/admin/accounts' }, { label: title }]"
        :sections="false"
      >
        <p class="max-w-prose wrap-anywhere text-muted-foreground" data-testid="account-intro">
          {{ intro }}
          <NuxtLink
            v-if="account.hasProfile"
            :to="`/users/${account.id}`"
            :class="textLink"
            data-testid="account-profile"
          >
            {{ t("admin.account.seeProfile") }}
          </NuxtLink>
        </p>
        <a href="#review" :class="[textLink, 'w-fit text-sm lg:hidden']">
          {{ t("admin.detail.goToReview") }}
        </a>
      </ModerationPageHeader>

      <div class="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <div class="grid min-w-0 gap-8">
          <section aria-labelledby="account-reports" class="grid gap-3">
            <Heading id="account-reports" level="h2">
              {{ t("admin.account.reports", { count: detail.reports.length }) }}
            </Heading>
            <p v-if="!detail.reports.length" class="text-muted-foreground">
              {{ t("admin.reports.empty") }}
            </p>
            <ModerationReportEntries v-else :reports="detail.reports" />
          </section>

          <section aria-labelledby="account-content" class="grid gap-3">
            <Heading id="account-content" level="h2">{{ t("admin.account.content") }}</Heading>
            <ul
              v-if="detail.worlds.length"
              class="rounded-lg border border-border bg-card"
              data-testid="account-worlds"
            >
              <li
                v-for="world in detail.worlds"
                :key="world.id"
                class="grid gap-2 border-b border-border px-5 py-4 last:border-b-0 md:px-6"
                data-testid="account-world"
              >
                <span class="flex flex-wrap items-center gap-2 font-medium">
                  <span class="min-w-0 wrap-anywhere">{{ world.name }}</span>
                  <UiBadge v-if="world.moderation?.hiddenAt" variant="warning">
                    {{ t("admin.account.hidden") }}
                  </UiBadge>
                </span>
                <ul v-if="world.calendars.length" class="grid gap-1.5">
                  <li
                    v-for="calendar in world.calendars"
                    :key="calendar.id"
                    class="flex flex-wrap items-center gap-2"
                  >
                    <NuxtLink
                      :to="`/admin/calendars/${calendar.id}`"
                      :class="[textLink, 'min-w-0 text-sm wrap-anywhere']"
                      data-testid="account-calendar"
                    >
                      {{ calendar.name }}
                    </NuxtLink>
                    <UiBadge v-if="calendar.moderation?.hiddenAt" variant="warning">
                      {{ t("admin.account.hidden") }}
                    </UiBadge>
                  </li>
                </ul>
                <div v-if="world.characters.length" class="grid gap-1.5">
                  <p :id="`characters-${world.id}`" class="text-caption text-muted-foreground">
                    {{
                      world.characterNb > world.characters.length
                        ? t("admin.account.someCharacters", {
                            shown: world.characters.length,
                            count: world.characterNb
                          })
                        : t("entity.character.namePlural")
                    }}
                  </p>
                  <ul class="grid gap-1.5" :aria-labelledby="`characters-${world.id}`">
                    <li
                      v-for="character in world.characters"
                      :key="character.id"
                      class="flex flex-wrap items-center gap-2"
                    >
                      <NuxtLink
                        :to="`/admin/reports/character/${character.id}`"
                        :class="[textLink, 'min-w-0 text-sm wrap-anywhere']"
                        data-testid="account-character"
                      >
                        {{ character.name }}
                      </NuxtLink>
                      <UiBadge v-if="character.moderation?.hiddenAt" variant="warning">
                        {{ t("admin.account.hidden") }}
                      </UiBadge>
                      <UiBadge v-else-if="character.hidden" variant="secondary">
                        {{ t("entity.character.private") }}
                      </UiBadge>
                    </li>
                  </ul>
                </div>
                <div v-if="world.maps.length" class="grid gap-1.5">
                  <p :id="`maps-${world.id}`" class="text-caption text-muted-foreground">
                    {{ t("entity.map.namePlural") }}
                  </p>
                  <ul class="grid gap-1.5" :aria-labelledby="`maps-${world.id}`">
                    <li
                      v-for="map in world.maps"
                      :key="map.id"
                      class="text-sm wrap-anywhere"
                      data-testid="account-map"
                    >
                      <NuxtLink
                        v-if="canOpenMaps(world)"
                        :to="mapPath(map.shortId)"
                        :class="textLink"
                        >{{ map.name }}</NuxtLink
                      >
                      <template v-else>{{ map.name }}</template>
                    </li>
                  </ul>
                </div>
              </li>
            </ul>
            <p class="text-caption text-muted-foreground">{{ t("admin.account.private") }}</p>
          </section>

          <section aria-labelledby="account-content-reports" class="grid gap-3">
            <Heading id="account-content-reports" level="h2">
              {{ t("admin.account.contentReports", { count: detail.reportedItems.length }) }}
            </Heading>
            <p v-if="!detail.reportedItems.length" class="text-muted-foreground">
              {{ t("admin.reports.empty") }}
            </p>
            <ul v-else class="rounded-lg border border-border bg-card">
              <li
                v-for="item in detail.reportedItems"
                :key="reportedItemKey(item)"
                class="grid gap-1 border-b border-border px-5 py-4 last:border-b-0 md:px-6"
                data-testid="account-reported-item"
              >
                <span class="flex flex-wrap items-center gap-2">
                  <NuxtLink
                    :to="reportedItemLink(item)"
                    :class="[textLink, 'min-w-0 font-medium wrap-anywhere']"
                  >
                    {{ item.title }}
                  </NuxtLink>
                  <UiBadge v-if="item.status !== 'open'" variant="secondary">
                    {{ t(`admin.reports.statuses.${item.status}`) }}
                  </UiBadge>
                </span>
                <span class="text-sm">{{ kindLine(item) }}. {{ reasonsText(item.reasons) }}</span>
                <span class="text-caption text-muted-foreground">{{ lastReported(item) }}</span>
              </li>
            </ul>
          </section>

          <section aria-labelledby="account-history" class="grid gap-2">
            <Heading id="account-history" level="h2">{{ t("admin.detail.history") }}</Heading>
            <p v-if="!detail.history.length" class="text-muted-foreground">
              {{ t("admin.detail.noHistory.account") }}
            </p>
            <ul v-else class="grid gap-4" data-testid="account-history">
              <li v-for="entry in detail.history" :key="entry.id" class="grid gap-1">
                <span class="text-caption text-muted-foreground">{{ when(entry.createdAt) }}</span>
                <span class="wrap-anywhere">{{ historySentence(entry) }}</span>
                <ModerationHistoryNote :entry />
              </li>
            </ul>
          </section>
        </div>

        <ModerationAccountPanel :detail @done="decided" />
      </div>
    </div>
  </div>
</template>
