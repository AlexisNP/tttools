import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup } from "@nuxt/test-utils/e2e"
import { createUser, createWorld, deleteUser, type TestUser } from "../e2e/helpers/supabase"
import { createPerfCalendar, type PerfCalendar } from "./calendars"
import { startHttp2Proxy } from "./http2Proxy"

type Page = Awaited<ReturnType<typeof createPage>>

const CPU_SLOWDOWN = 4
const SLOW_NETWORK = {
  offline: false,
  latency: 150,
  downloadThroughput: 200_000,
  uploadThroughput: 90_000
}

const median = (values: number[]) =>
  Math.round(values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]!)

describe("calendar performance", async () => {
  const host = inject("e2eHost")
  await setup({ host, browser: true })

  let gm: TestUser
  let proxy: Awaited<ReturnType<typeof startHttp2Proxy>>
  let typical: PerfCalendar
  let heavy: PerfCalendar
  const moves: Record<string, Record<string, number>> = {}
  const loads: Record<string, Record<string, number>> = {}

  beforeAll(async () => {
    gm = await createUser("Perf GM")
    const world = await createWorld(gm)
    ;[proxy, typical, heavy] = await Promise.all([
      startHttp2Proxy(host),
      createPerfCalendar(world.id, { events: 200, repeated: 15, moons: 2, years: 2 }),
      createPerfCalendar(world.id, { events: 1500, repeated: 100, moons: 4, years: 8 })
    ])
  })
  afterAll(async () => {
    mkdirSync(".perf", { recursive: true })
    writeFileSync(".perf/results.json", JSON.stringify({ moves, loads }, null, 2))
    proxy?.stop()
    await deleteUser(gm)
  })

  async function newPage(origin: string, asGm: boolean) {
    const page = await createPage(undefined, {
      viewport: { width: 1440, height: 900 },
      ignoreHTTPSErrors: true
    })
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: origin },
        ...(asGm ? gm.cookies.map((cookie) => ({ ...cookie, url: origin })) : [])
      ])
    return { page, session: await page.context().newCDPSession(page) }
  }

  const pathOf = (calendar: PerfCalendar, asGm: boolean) =>
    asGm ? `/my/calendars/${calendar.id}` : `/calendars/${calendar.shortId}`

  const timeMove = (page: Page, move: "next" | "month" | "year") =>
    page.evaluate(
      (move) =>
        new Promise<number>((resolve) => {
          const root = document.querySelector("#__nuxt") as unknown as {
            __vue_app__: { config: { globalProperties: { $pinia: never } } }
          }
          const { _s: stores } = root.__vue_app__.config.globalProperties.$pinia as {
            _s: Map<string, { setViewType: (type: string) => void }>
          }
          requestAnimationFrame(() => {
            const start = performance.now()
            if (move === "next") {
              document
                .querySelector<HTMLButtonElement>('[data-testid="subnav-future-near"]')!
                .click()
            } else stores.get("calendar")!.setViewType(move)
            requestAnimationFrame(() => {
              const painted = new MessageChannel()
              painted.port1.onmessage = () => resolve(performance.now() - start)
              painted.port2.postMessage(null)
            })
          })
        }),
      move
    )

  it.each([
    { name: "typical, guest", size: "typical", asGm: false },
    { name: "typical, GM", size: "typical", asGm: true },
    { name: "heavy, GM", size: "heavy", asGm: true }
  ])("moves: $name", async ({ name, size, asGm }) => {
    const { page, session } = await newPage(host, asGm)
    await page.goto(host + pathOf(size === "heavy" ? heavy : typical, asGm), {
      waitUntil: "networkidle"
    })
    await page.waitForTimeout(500)
    await session.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN })

    const times = async (
      count: number,
      before: () => Promise<unknown>,
      move: "next" | "month" | "year"
    ) => {
      const values: number[] = []
      for (let run = 0; run < count; run++) {
        await before()
        await page.waitForTimeout(150)
        values.push(await timeMove(page, move))
      }
      return median(values)
    }
    const nothing = async () => {}
    moves[name] = {
      "next month": await times(13, nothing, "next"),
      "month to year": await times(5, () => timeMove(page, "month"), "year"),
      "next year": await times(5, nothing, "next"),
      "year to month": await times(5, () => timeMove(page, "year"), "month")
    }
    expect(Object.values(moves[name]).every((time) => time > 0)).toBe(true)
    await page.close()
  })

  it.each([
    { name: "guest", asGm: false },
    { name: "GM", asGm: true }
  ])("load over HTTP/2: $name", async ({ name, asGm }) => {
    const address = proxy.origin + pathOf(typical, asGm)
    const loadOnce = async () => {
      const { page, session } = await newPage(proxy.origin, asGm)
      await session.send("Network.emulateNetworkConditions", SLOW_NETWORK)
      await session.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN })
      await page.goto(address, { waitUntil: "commit" })
      const hydrated = await page.waitForFunction(() => {
        const root = document.querySelector("#__nuxt") as unknown as {
          __vue_app__?: { $nuxt?: { isHydrating: boolean } }
        } | null
        const nuxt = root?.__vue_app__?.$nuxt
        return nuxt && !nuxt.isHydrating ? performance.now() : null
      })
      const usable = (await hydrated.jsonValue())!
      const paint = await page.evaluate(
        () => performance.getEntriesByName("first-contentful-paint")[0]!.startTime
      )
      await page.close()
      return { paint, usable }
    }
    const runs = await Promise.all([loadOnce(), loadOnce(), loadOnce()])
    loads[name] = {
      "first paint": median(runs.map((run) => run.paint)),
      usable: median(runs.map((run) => run.usable))
    }
    expect(loads[name]["first paint"]).toBeGreaterThan(0)
  })
})
