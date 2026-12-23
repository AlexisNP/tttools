<script setup lang="ts">
import type { NuxtError } from "#app"
import { PhArrowBendDoubleUpLeft } from "@phosphor-icons/vue"

const { locale } = useI18n()
const { siteUrl } = useRuntimeConfig().public

useHead({
  htmlAttrs: { lang: locale },
  titleTemplate: (titleChunk) => {
    return titleChunk ? `${titleChunk} · TTTools` : "TTTools"
  },
  meta: [
    { name: "charset", content: "UTF-8" },
    { name: "viewport", content: "width=device-width, initial-scale=1.0" },
    { name: "author", content: "Alexis Pelé" },
    { name: "generator", content: "Nuxt" },
    { name: "msapplication-TileColor", content: "00aba9" },
    { name: "theme-color", content: "00aba9" },
    { name: "og:type", content: "tabletop-tools" },
    { name: "og:url", content: siteUrl },
    { name: "robots", content: "noindex, nofollow" }
  ],
  link: [
    { rel: "apple-touch-icon", sizes: "76x76", href: "/apple-touch-icon.png" },
    { rel: "icon", sizes: "32x32", type: "image/png", href: "/favicon-32x32.png" },
    { rel: "icon", sizes: "16x16", type: "image/png", href: "/favicon-16x16.png" },
    { rel: "manifest", href: "/site.webmanifest" },
    { rel: "mask-icon", href: "/safari-pinned-tab.svg", color: "#6595b4" }
  ]
})

const props = defineProps({
  // eslint-disable-next-line vue/require-default-prop
  error: Object as () => NuxtError
})

const { statusCode } = props.error!

let titleKey: string
let descriptionKey: string
let subDescriptionKey: string

switch (statusCode) {
  case 404:
    titleKey = "error.notFound.title"
    descriptionKey = "error.notFound.descriptionMain"
    subDescriptionKey = "error.notFound.descriptionSub"
    break

  case 500:
    titleKey = "error.unknownServer.title"
    descriptionKey = "error.unknownServer.descriptionMain"
    subDescriptionKey = "error.unknownServer.descriptionSub"
    break

  default:
    titleKey = "error.default.title"
    descriptionKey = "error.default.descriptionMain"
    subDescriptionKey = "error.default.descriptionSub"
    break
}
</script>

<template>
  <main>
    <Head>
      <Title>{{ $t(titleKey) }}</Title>
    </Head>

    <ScenePattern class="min-h-dvh">
      <div class="grid justify-items-start gap-4">
        <Heading level="h1">
          {{ $t(titleKey) }}
        </Heading>

        <div>
          <p>{{ $t(descriptionKey) }}</p>
          <p>{{ $t(subDescriptionKey) }}</p>
        </div>

        <UiButton variant="default" class="gap-2" as-child>
          <RouterLink to="/">
            <PhArrowBendDoubleUpLeft size="24" />

            {{ $t("ui.backToHome") }}
          </RouterLink>
        </UiButton>
      </div>
    </ScenePattern>
  </main>
</template>

<style lang="scss" scoped>
.wrapper > * {
  height: 100%;
}
</style>
