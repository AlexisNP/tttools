<script lang="ts" setup>
import { PhFlag } from "@phosphor-icons/vue"
import type { APIError } from "@@/models/Errors"
import type { PublicProfile } from "@@/models/Profile"
import { textLink } from "@/lib/interactive"
import { isUuid } from "~/utils/Regex"

definePageMeta({
  validate: (route) => isUuid(String(route.params.id))
})

const { t } = useI18n()
const route = useRoute()
const requestEvent = useRequestEvent()
const user = useSupabaseUser()
const { reportItem } = useModeration()

const id = String(route.params.id)

const { data: profile, error } = await useFetch<PublicProfile, { data?: APIError }>(
  `/api/users/${id}`,
  { key: `profile-${id}` }
)

const notFound = computed(() =>
  Boolean(error.value?.data?.data?.errors?.some(({ code }) => code === "profile_not_found"))
)
if (!profile.value && !notFound.value) {
  throw createError({ statusCode: 500, statusMessage: "Profile not loaded", fatal: true })
}
if (requestEvent && notFound.value) setResponseStatus(requestEvent, 404)

const isOwn = computed(() => user.value?.sub === id)
const name = computed(() => profile.value?.name || t("profile.unnamedTitle"))
const worlds = computed(() => profile.value?.worlds ?? [])
const counts = computed(() => {
  const calendarNb = worlds.value.reduce((sum, { calendars }) => sum + calendars.length, 0)
  const characterNb = worlds.value.reduce((sum, world) => sum + world.characterNb, 0)
  const parts = [t("account.count.worlds", worlds.value.length)]
  if (calendarNb) parts.push(t("account.count.calendars", calendarNb))
  if (characterNb) parts.push(t("account.count.characters", characterNb))
  return t("profile.counts", { list: parts.slice(0, -1).join(", "), last: parts.at(-1) })
})
</script>

<template>
  <div class="px-4 py-8 md:px-14">
    <Head>
      <Title>{{ profile ? name : $t("profile.notFound.title") }}</Title>
      <Meta name="robots" content="noindex, nofollow" />
    </Head>

    <ScenePattern v-if="!profile" class="min-h-96 rounded-xl">
      <div class="grid justify-items-start gap-4" data-testid="profile-not-found">
        <Heading level="h1">{{ $t("profile.notFound.title") }}</Heading>
        <p>{{ $t("profile.notFound.text") }}</p>
        <UiButton as-child>
          <NuxtLink to="/explore">{{ $t("profile.notFound.link") }}</NuxtLink>
        </UiButton>
      </div>
    </ScenePattern>

    <div v-else class="grid gap-8">
      <header class="grid gap-4">
        <div
          v-if="isOwn"
          class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-border bg-card px-5 py-3 text-sm"
          data-testid="profile-own"
        >
          <p>{{ $t("profile.own") }}</p>
          <NuxtLink to="/my/account#public-name" :class="textLink">
            {{ $t("profile.change") }}
          </NuxtLink>
        </div>

        <div class="flex flex-col items-start justify-between gap-4 md:flex-row">
          <Heading level="h1" class="min-w-0">
            <span class="min-w-0 wrap-anywhere" data-testid="profile-name">{{ name }}</span>
          </Heading>
          <ModerationReportButton
            v-if="!isOwn"
            variant="outline"
            class="shrink-0 gap-2"
            :item="{ target: 'account', accountId: profile.id, name }"
          >
            <PhFlag size="18" aria-hidden="true" />
            {{ $t("profile.report") }}
          </ModerationReportButton>
        </div>

        <p v-if="worlds.length" class="text-muted-foreground" data-testid="profile-counts">
          {{ counts }}
        </p>
      </header>

      <p
        v-if="!worlds.length"
        class="rounded-lg border border-border bg-card px-5 py-4 text-muted-foreground"
        data-testid="profile-empty"
      >
        {{ $t("profile.empty") }}
      </p>

      <template v-for="(world, index) in worlds" :key="world.id">
        <SceneDivider v-if="index > 0" drawing="moons" />
        <section
          class="grid gap-3"
          :aria-labelledby="`profile-world-${world.id}`"
          data-testid="profile-world"
        >
          <Heading :id="`profile-world-${world.id}`" level="h2">
            <span class="min-w-0 wrap-anywhere">{{ world.name }}</span>
          </Heading>
          <RichText
            v-if="world.description"
            class="content max-w-prose wrap-anywhere"
            :html="world.description"
          />
          <ul
            v-if="world.calendars.length"
            class="grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3"
          >
            <li v-for="calendar in mainFirst(world.calendars)" :key="calendar.id">
              <CalendarPreviewCard
                :calendar="calendar"
                :is-main="world.calendars.length > 1 && calendar.isMain"
              />
            </li>
          </ul>
          <CharacterProfileCards
            v-if="world.characterNb"
            :world
            :class="{ 'mt-4': world.calendars.length }"
          />
        </section>
      </template>
    </div>

    <LazyModerationReportDialog v-if="reportItem" />
  </div>
</template>
