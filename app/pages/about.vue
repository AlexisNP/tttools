<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"

const { locale } = useI18n()

const {
  data: page,
  refresh,
  status
} = useLazyAsyncData("about-legal", () =>
  $fetch("/api/content/legal", { query: { locale: locale.value } })
)

watch(locale, () => refresh())
</script>

<template>
  <Head>
    <Title>{{ $t("pages.about.title") }}</Title>
  </Head>

  <div class="overflow-y-auto px-4 py-8 md:px-14 grid gap-4 grid-rows-[auto_1fr]">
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
  </div>
</template>
