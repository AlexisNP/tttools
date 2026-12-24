import { execSync, spawn, type ChildProcess } from "node:child_process"
import type { TestProject } from "vitest/node"

/**
 * Builds the app once and serves it for every e2e test file,
 * instead of letting each file run its own build.
 *
 * - E2E_HOST=http://localhost:3000  test an already running server, skip build and start
 * - E2E_SKIP_BUILD=1                reuse the existing .output/
 */
const PORT = 3199
const SUPABASE_URL = "http://127.0.0.1:54421"

declare module "vitest" {
  export interface ProvidedContext {
    e2eHost: string
    supabase: { url: string; publishableKey: string; secretKey: string; mailpitUrl: string }
  }
}

/** Local stack URLs and keys (local-only values, from `supabase status`) */
function readSupabaseStatus() {
  const out = execSync("pnpm exec supabase status -o json", { encoding: "utf8", stdio: "pipe" })
  const status = JSON.parse(out.slice(out.indexOf("{")))
  return {
    url: status.API_URL,
    publishableKey: status.PUBLISHABLE_KEY,
    secretKey: status.SECRET_KEY,
    mailpitUrl: status.MAILPIT_URL
  }
}

async function waitFor(url: string, timeoutMs: number) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.status < 500) return
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error(`${url} did not answer within ${timeoutMs / 1000}s`)
}

export default async function setup(project: TestProject) {
  try {
    await fetch(`${SUPABASE_URL}/auth/v1/health`)
  } catch {
    throw new Error(
      `Local Supabase is not reachable at ${SUPABASE_URL}. Run \`pnpm exec supabase start\` first.`
    )
  }

  project.provide("supabase", readSupabaseStatus())

  if (process.env.E2E_HOST) {
    project.provide("e2eHost", process.env.E2E_HOST)
    return
  }

  if (!process.env.E2E_SKIP_BUILD) {
    execSync("pnpm exec nuxt build", {
      stdio: "inherit",
      env: { ...process.env, DESIGN_KIT: "1" }
    })
  }

  process.loadEnvFile(".env")
  const server: ChildProcess = spawn("node", [".output/server/index.mjs"], {
    env: {
      ...process.env,
      PORT: String(PORT),
      NUXT_PUBLIC_INDEXABLE: "true",
      NUXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_URL,
      NUXT_PUBLIC_SUPABASE_KEY: process.env.SUPABASE_KEY
    },
    stdio: "ignore"
  })

  const host = `http://localhost:${PORT}`
  await waitFor(host, 30_000)
  project.provide("e2eHost", host)

  return () => {
    server.kill()
  }
}
