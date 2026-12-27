<script setup lang="ts">
import { ConfigProvider } from "reka-ui"

const { locale } = useI18n()
const { siteUrl } = useRuntimeConfig().public

const announcement = useTemplateRef("announcement")
const { height: announcementHeight } = useElementSize(announcement, undefined, {
  box: "border-box"
})

/**
 * The page's language on <html>, following the one chosen: screen readers pick their voice
 * from it, and browsers their hyphenation and translation offers. Without it, French pages
 * were read with an English voice.
 */
useHead({ htmlAttrs: { lang: locale } })

useSeoMeta({
  ogSiteName: "TTTools",
  ogType: "website",
  ogTitle: "%s",
  ogImage: siteHref("/images/previews/site.png", siteUrl),
  twitterCard: "summary_large_image"
})

useHead({
  titleTemplate: (titleChunk) => {
    return titleChunk ? `${titleChunk} · TTTools` : "TTTools"
  },
  meta: [
    { name: "charset", content: "UTF-8" },
    { name: "viewport", content: "width=device-width, initial-scale=1.0" },
    { name: "author", content: "Alexis Pelé" },
    { name: "generator", content: "Nuxt" },
    { name: "msapplication-TileColor", content: "00aba9" },
    { name: "theme-color", content: "#2F5D57" },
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
</script>

<template>
  <div
    class="flex h-screen flex-col"
    :style="{ '--navbar-viewport': `calc(100dvh - ${announcementHeight}px)` }"
  >
    <NuxtLoadingIndicator color="var(--primary)" />

    <Announcement ref="announcement" />

    <div class="min-h-0 flex-1">
      <ConfigProvider>
        <NuxtLayout>
          <NuxtPage />
        </NuxtLayout>
      </ConfigProvider>
    </div>

    <ClientOnly>
      <UiToaster />
    </ClientOnly>
  </div>
</template>

<style lang="scss" scoped>
.has-sidebar {
  position: relative;
  isolation: isolate;

  &::after {
    content: "";
    display: block;
    position: fixed;
    inset: 0;
    z-index: 30;
  }
}
</style>
