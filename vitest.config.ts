import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"
import { defineVitestProject } from "@nuxt/test-utils/config"

const root = fileURLToPath(new URL(".", import.meta.url))
const alias = {
  "#shared": `${root}shared`,
  "#layers/moderation": `${root}layers/moderation`,
  "@@": root,
  "~~": root,
  "@": `${root}app`,
  "~": `${root}app`
}

export default defineConfig({
  test: {
    projects: [
      // Pure functions (schemas, utils, date math): plain Node, no Nuxt runtime
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["test/unit/**/*.{test,spec}.ts"],
          environment: "node"
        }
      },

      // Stores, components, middleware: inside a Nuxt app (happy-dom)
      await defineVitestProject({
        test: {
          name: "nuxt",
          include: ["test/nuxt/**/*.{test,spec}.ts"],
          environment: "nuxt",
          environmentOptions: {
            nuxt: {
              domEnvironment: "happy-dom",
              overrides: {
                // Never reach a real Supabase from this layer: auth is mocked per test
                supabase: {
                  url: "http://supabase.test",
                  key: "test-publishable-key",
                  redirect: false
                }
              }
            }
          }
        }
      }),

      // Real production build + local Supabase (+ browser). Needs `supabase start`.
      {
        resolve: { alias },
        test: {
          name: "e2e",
          include: ["test/e2e/**/*.{test,spec}.ts"],
          environment: "node",
          globalSetup: ["test/e2e/global-setup.ts"],
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 120_000,
          expect: { poll: { timeout: 10_000 } }
        }
      },

      ...(process.env.PERF
        ? [
            {
              resolve: { alias },
              test: {
                name: "perf",
                include: ["test/perf/**/*.perf.spec.ts"],
                environment: "node" as const,
                globalSetup: ["test/e2e/global-setup.ts"],
                fileParallelism: false,
                testTimeout: 120_000,
                hookTimeout: 120_000
              }
            }
          ]
        : [])
    ],

    coverage: {
      provider: "v8",
      include: ["app/**/*.{ts,vue}", "shared/**/*.ts", "models/**/*.ts", "server/**/*.ts"],
      // shadcn-vue primitives are generated code
      exclude: ["app/components/ui/**"],
      reporter: ["text-summary", "html"]
    }
  }
})
