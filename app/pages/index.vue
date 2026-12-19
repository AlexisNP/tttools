<script lang="ts" setup>
useHead({
  titleTemplate: null
})

definePageMeta({
  layout: "public"
})
</script>

<template>
  <div class="px-4 py-4 md:px-14 md:py-8">
    <Head>
      <Title> TTTools — {{ $t("head.title") }} </Title>
      <Meta name="description" :content="$t('head.description')" />
    </Head>

    <HomeHero />
  </div>
</template>
