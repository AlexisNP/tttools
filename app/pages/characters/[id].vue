<script lang="ts" setup>
import { PhFlag } from "@phosphor-icons/vue"
import { CHARACTER_PORTRAIT_BUCKET, type Character } from "@@/models/Characters"
import { textLink } from "@/lib/interactive"

const { t } = useI18n()
const { siteUrl } = useRuntimeConfig().public
const requestEvent = useRequestEvent()
const user = useSupabaseUser()
const { setActiveCalendar } = useCalendar()
const { reportItem } = useModeration()

const shortId = String(useRoute().params.id)

const { data: loaded, error } = await useFetch<{ data: Character | null }>(
  "/api/characters/query",
  { key: `character-${shortId}`, query: { shortId } }
)
if (error.value) {
  throw createError({ statusCode: 500, statusMessage: "Character not loaded", fatal: true })
}

const character = computed(() => loaded.value?.data)
const world = computed(() => character.value?.world)
const isOwn = computed(() => Boolean(user.value) && user.value?.sub === world.value?.gmId)

if (requestEvent && !character.value) setResponseStatus(requestEvent, 404)
if (character.value?.calendar) {
  setActiveCalendar({ ...character.value.calendar, events: [], categories: [] })
}

if (import.meta.server && character.value) {
  const { name, description, portraitPath } = character.value
  const portraits = useSupabaseClient().storage.from(CHARACTER_PORTRAIT_BUCKET)
  useSeoMeta({
    ogTitle: name,
    ogDescription: description,
    ogUrl: siteHref(characterPath(shortId), siteUrl),
    ogImage: portraitPath
      ? portraits.getPublicUrl(portraitPath).data.publicUrl
      : siteHref(landscapePath(world.value?.scene), siteUrl),
    ogImageWidth: portraitPath ? undefined : 1200,
    ogImageHeight: portraitPath ? undefined : 630,
    ogImageAlt: portraitPath ? t("entity.character.portrait.alt", { name }) : undefined,
    twitterCard: portraitPath ? "summary" : "summary_large_image"
  })
}
</script>

<template>
  <div class="px-4 py-6 md:px-14 md:py-10">
    <Head>
      <Title>{{ character?.name ?? $t("entity.character.notFound") }}</Title>
      <Meta name="robots" content="noindex, nofollow" />
    </Head>

    <template v-if="character">
      <div
        v-if="isOwn"
        class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-border bg-card px-5 py-3 text-sm"
        data-testid="character-own"
      >
        <p>{{ $t("entity.character.own") }}</p>
        <NuxtLink :to="`/my/characters/${character.id}`" :class="textLink">
          {{ $t("entity.character.edit") }}
        </NuxtLink>
      </div>

      <CharacterProfile :sections="character.sections ?? []" :character read-only>
        <template #header>
          <i18n-t
            v-if="world?.gmId"
            keypath="entity.character.byAuthor"
            tag="p"
            scope="global"
            class="text-sm wrap-anywhere text-muted-foreground"
            data-testid="character-author"
          >
            <template #author><AuthorLink :id="world.gmId" :name="world.authorName" /></template>
            <template #world>{{ world.name }}</template>
          </i18n-t>
          <ModerationReportButton
            v-if="!isOwn"
            type="button"
            size="sm"
            variant="outline"
            class="mt-2 gap-1.5 justify-self-start"
            :aria-label="$t('report.entry.character')"
            :item="{ target: 'character', targetId: character.id, name: character.name }"
          >
            <PhFlag size="16" aria-hidden="true" />
            {{ $t("report.entry.short") }}
          </ModerationReportButton>
        </template>
      </CharacterProfile>
    </template>

    <ScenePattern v-else class="min-h-96 rounded-xl">
      <div class="grid justify-items-start gap-4" data-testid="character-not-found">
        <Heading level="h1">{{ $t("entity.character.notFound") }}</Heading>
        <p>{{ $t("entity.character.notFoundText") }}</p>
        <UiButton as-child>
          <NuxtLink to="/explore">{{ $t("profile.notFound.link") }}</NuxtLink>
        </UiButton>
      </div>
    </ScenePattern>
    <LazyModerationReportDialog v-if="reportItem" />
  </div>
</template>
