import tailwindcss from "@tailwindcss/vite"

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  devtools: { enabled: true },

  modules: [
    "@nuxtjs/supabase",
    "@pinia/nuxt",
    "@vueuse/nuxt",
    "@nuxtjs/color-mode",
    "@nuxt/eslint",
    "shadcn-nuxt",
    "@nuxtjs/i18n",
    "@nuxt/content"
  ],

  css: ["@/assets/main.css"],

  imports: { dirs: ["utils/**"] },

  // Listed as a plain folder: by default, Nuxt registers all of components/global on the whole
  // app, and every page then fetches those components ahead, the text editor included
  components: ["~/components/global", "~/components"],

  runtimeConfig: {
    release: "",
    public: {
      siteUrl: "http://localhost:3000",
      indexable: false
    }
  },

  routeRules: {
    "/my/**": { headers: { "x-robots-tag": "noindex, nofollow" } }
  },

  app: {
    head: {
      // The two faces every page shows first; the other weights and subsets load when used
      link: [
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          crossorigin: "",
          href: "/fonts/zen-kaku-gothic-new-400-latin.woff2"
        },
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          crossorigin: "",
          href: "/fonts/bacasime-antique-400-latin.woff2"
        }
      ]
    }
  },

  vite: {
    plugins: [tailwindcss()]
  },

  i18n: {
    vueI18n: "./i18n.config.ts",
    strategy: "no_prefix",
    // Without it, visitors sending no Accept-Language get vue-i18n's "en-US" default
    defaultLocale: "en",
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: "tttools_lang"
    },
    locales: [
      {
        code: "en",
        name: "English"
      },
      {
        code: "fr",
        name: "Français"
      }
    ]
  },

  supabase: {
    // No generated database types (supabase gen types) in this project yet
    types: false,
    redirectOptions: {
      login: "/",
      callback: "/my/",
      exclude: [
        "/calendars(/*)?",
        "/explore(/*)?",
        "/characters(/*)?",
        "/maps(/*)?",
        "/users(/*)?",
        "/about(/*)?",
        "/privacy(/*)?",
        "/rules(/*)?",
        "/kit(/*)?"
      ]
    }
  },

  shadcn: {
    prefix: "Ui",
    componentDir: "./app/components/ui"
  },

  colorMode: {
    classSuffix: "",
    preference: "system",
    fallback: "light"
  },

  eslint: {},

  typescript: {
    // test/nuxt is in the app context by default; add the other test folders
    tsConfig: {
      include: ["../test/unit/**/*", "../test/e2e/**/*", "../test/perf/**/*", "../vitest.config.ts"]
    }
  },

  nitro: {
    // Ship .gz/.br next to static assets: the node-server preset doesn't compress on the fly
    compressPublicAssets: true
  },

  compatibilityDate: "2026-12-23"
})
