import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { HomeHero, PublicFooter } from "#components"

describe("HomeHero", () => {
  it("titles the page with an h1, or the heading level it is given", async () => {
    const page = await mountSuspended(HomeHero)
    expect(page.get("h1").text()).toBe("Track the passage of time within your worlds.")

    const kit = await mountSuspended(HomeHero, { props: { titleTag: "h2" } })
    expect(kit.find("h1").exists()).toBe(false)
    expect(kit.get("h2").text()).toBe("Track the passage of time within your worlds.")
  })

  it("sets the sample date in bold inside its sentence", async () => {
    const wrapper = await mountSuspended(HomeHero)

    expect(wrapper.get("strong").text()).toBe("14th of Brumelune, 1452")
    expect(wrapper.text()).toContain(
      "It is the 14th of Brumelune, 1452, and the moon is waxing gibbous on The Shattered Coast."
    )
  })

  it("links to the explore page and lays the sample eras on the ruler", async () => {
    const wrapper = await mountSuspended(HomeHero)

    expect(wrapper.get('a[href="/explore"]').text()).toBe("Browse shared calendars")
    expect(wrapper.findAll("li").map((item) => item.text())).toEqual([
      "Age of ash, year 0",
      "Founding of Vel, 612",
      "The long winter, 1103",
      "Today, 1452"
    ])
  })
})

describe("PublicFooter", () => {
  it("names its links apart from the navbar's and marks the current page", async () => {
    const wrapper = await mountSuspended(PublicFooter, { route: "/about" })

    expect(wrapper.get("nav").attributes("aria-label")).toBe("Footer links")
    expect(wrapper.findAll("nav a").map((link) => link.attributes("aria-current"))).toEqual([
      undefined,
      undefined,
      "page",
      undefined,
      undefined
    ])
  })
})
