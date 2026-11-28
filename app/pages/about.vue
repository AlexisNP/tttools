<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"

const { locale } = useI18n()

definePageMeta({
  layout: "public"
})

// Goes through a server route rather than queryCollection: a client-side
// queryCollection would load Nuxt Content's in-browser SQLite (~1 MB).
// Refetch explicitly on a real locale change rather than passing a reactive query to
// useFetch: i18n re-triggers the locale during hydration, which made useFetch refetch
// mid-hydration (spinner replaces the server-rendered content, hydration mismatch).
const {
  data: page,
  refresh,
  status
} = useLazyAsyncData("about-legal", () =>
  // Without an Accept-Language header (crawlers, headless browsers) the server-side locale
  // is vue-i18n's "en-US" default (no defaultLocale configured); messages fall back to "en",
  // so match that here
  $fetch("/api/content/legal", { query: { locale: locale.value.split("-")[0] } })
)

watch(locale, () => refresh())
</script>

<template>
  <Head>
    <Title>{{ $t("pages.about.title") }}</Title>
  </Head>

  <main class="overflow-y-auto py-8 px-5 md:px-8 grid gap-4 grid-rows-[auto_1fr]">
    <Heading level="h1">
      {{ $t("pages.about.title") }}
    </Heading>

    <div v-if="status === 'pending'" class="grid place-items-center">
      <PhCircleNotch size="50" class="opacity-33 animate-spin" />
    </div>

    <LazyContentRenderer
      v-else-if="status === 'success' && page"
      :value="page"
      class="content max-w-4xl"
    />
  </main>
</template>
