<script lang="ts" setup>
const { t } = useI18n()
const { siteUrl } = useRuntimeConfig().public

useHead({
  titleTemplate: null
})
useIndexable(() => "/")
useStructuredData(() => siteNodes(t("pages.home.tagline"), siteUrl))
</script>

<template>
  <div class="px-4 py-4 md:px-14 md:py-8">
    <Head>
      <Title> TTTools · {{ $t("head.title") }} </Title>
      <Meta name="description" :content="$t('head.description')" />
    </Head>

    <HomeHero />
  </div>
</template>
