<script lang="ts" setup>
import { PhDownloadSimple, PhFlag } from "@phosphor-icons/vue"
import type { RelationshipMap } from "@@/models/RelationshipMaps"
import { textLink } from "@/lib/interactive"

const { siteUrl } = useRuntimeConfig().public
const requestEvent = useRequestEvent()
const user = useSupabaseUser()
const { reportItem } = useModeration()

const shortId = String(useRoute().params.id)

const { data: loaded, error } = await useFetch<{ data: RelationshipMap | null }>(
  "/api/maps/query",
  { key: `map-${shortId}`, query: { shortId } }
)
throwLoadError(error.value, "Map not loaded")

const map = computed(() => loaded.value?.data)
const world = computed(() => map.value?.world)
const items = computed(() => map.value?.items ?? [])
const relationships = computed(() => map.value?.relationships ?? [])
const isOwn = computed(() => Boolean(user.value) && user.value?.sub === world.value?.gmId)

const isDownloading = ref(false)
const hasOpenedImage = useOpenedOnce(isDownloading)

if (requestEvent && !map.value) setResponseStatus(requestEvent, 404)

if (import.meta.server && map.value) {
  useSeoMeta({
    ogTitle: map.value.name,
    ogUrl: siteHref(mapPath(shortId), siteUrl),
    ogImage: siteHref(landscapePath(world.value?.scene), siteUrl),
    ogImageWidth: 1200,
    ogImageHeight: 630
  })
}
</script>

<template>
  <div class="px-4 py-6 md:px-14 md:py-10">
    <Head>
      <Title>{{ map?.name ?? $t("entity.map.notFound") }}</Title>
      <Meta name="robots" content="noindex, nofollow" />
    </Head>

    <template v-if="map">
      <div
        v-if="isOwn"
        class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-border bg-card px-5 py-3 text-sm"
        data-testid="map-own"
      >
        <p>{{ $t("entity.map.own") }}</p>
        <NuxtLink :to="`/my/maps/${map.id}`" :class="textLink">
          {{ $t("entity.map.edit") }}
        </NuxtLink>
      </div>

      <header class="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div class="grid min-w-0 gap-2.5">
          <Heading level="h1" class="wrap-anywhere">{{ map.name }}</Heading>
          <i18n-t
            v-if="world?.gmId"
            keypath="entity.character.byAuthor"
            tag="p"
            scope="global"
            class="text-sm wrap-anywhere text-muted-foreground"
            data-testid="map-author"
          >
            <template #author><AuthorLink :id="world.gmId" :name="world.authorName" /></template>
            <template #world>{{ world.name }}</template>
          </i18n-t>
        </div>
        <div class="flex flex-wrap gap-2">
          <UiButton
            v-if="items.length"
            type="button"
            size="sm"
            variant="outline"
            class="gap-1.5"
            data-testid="map-download"
            @click="isDownloading = true"
          >
            <PhDownloadSimple size="16" aria-hidden="true" />
            {{ $t("entity.map.image.download") }}
          </UiButton>
          <ModerationReportButton
            v-if="!isOwn && world?.id"
            type="button"
            size="sm"
            variant="outline"
            class="gap-1.5"
            :aria-label="$t('report.entry.world')"
            :item="{ target: 'world', targetId: world.id, name: world.name }"
          >
            <PhFlag size="16" aria-hidden="true" />
            {{ $t("report.entry.short") }}
          </ModerationReportButton>
        </div>
      </header>

      <div
        v-if="items.length"
        class="h-[min(70svh,38.75rem)] overflow-hidden rounded-lg border"
        data-testid="map-drawing"
      >
        <LazyMapCanvas :items :relationships read-only />
      </div>
      <p v-else class="text-muted-foreground" data-testid="map-nothing">
        {{ $t("entity.map.nothing") }}
      </p>
      <LazyMapDialogImage
        v-if="hasOpenedImage"
        :open="isDownloading"
        :name="map.name"
        :world="world?.name ?? ''"
        :items
        :relationships
        @close="isDownloading = false"
      />
    </template>

    <NotFound
      v-else
      :title="$t('entity.map.notFound')"
      :text="$t('entity.map.notFoundText')"
      to="/explore"
      data-testid="map-not-found"
    />
    <LazyModerationReportDialog v-if="reportItem" />
  </div>
</template>
