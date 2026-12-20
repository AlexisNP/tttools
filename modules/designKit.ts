import { createResolver, defineNuxtModule, extendPages } from "nuxt/kit"

/**
 * Adds the design kit page (/kit) in development, or in a build made with DESIGN_KIT=1 (the
 * e2e build). A plain production build has no such route and does not bundle the kit.
 */
export default defineNuxtModule({
  meta: { name: "design-kit" },
  setup(_options, nuxt) {
    if (!nuxt.options.dev && process.env.DESIGN_KIT !== "1") return

    const { resolve } = createResolver(import.meta.url)
    extendPages((pages) => {
      pages.push({
        name: "design-kit",
        path: "/kit",
        file: resolve("../app/kit/KitPage.vue"),
        meta: { layout: false }
      })
    })
  }
})
