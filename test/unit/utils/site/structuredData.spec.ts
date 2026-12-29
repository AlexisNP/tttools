import { describe, expect, it } from "vitest"
import {
  calendarNode,
  calendarNodes,
  calendarPath,
  exploreNodes,
  jsonLdDocument,
  siteHref,
  siteNodes,
  type DescribedCalendar
} from "~/utils/site/structuredData"

const SITE = "https://calendars.test"

const annals: DescribedCalendar = {
  shortId: "annals",
  name: "Annals of Vel",
  world: { name: "Vel", authorName: "Mira" }
}
const unsigned: DescribedCalendar = {
  shortId: "tides",
  name: "Tides",
  world: { name: "Vel", authorName: null }
}

describe("siteHref", () => {
  it("gives the same address with or without a slash after the site's", () => {
    expect(siteHref("/explore", SITE)).toBe(`${SITE}/explore`)
    expect(siteHref("/explore", `${SITE}/`)).toBe(`${SITE}/explore`)
    expect(siteHref("/", SITE)).toBe(`${SITE}/`)
  })
})

describe("calendarPath", () => {
  it("escapes the calendar's public id", () => {
    expect(calendarPath("a/b?c")).toBe("/calendars/a%2Fb%3Fc")
  })
})

describe("jsonLdDocument", () => {
  it("puts the nodes in one schema.org graph, without their missing properties", () => {
    expect(JSON.parse(jsonLdDocument([calendarNode(unsigned, SITE)]))).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CreativeWork",
          "@id": `${SITE}/calendars/tides`,
          url: `${SITE}/calendars/tides`,
          name: "Tides"
        }
      ]
    })
  })
})

describe("siteNodes", () => {
  it("describes the site and the app at the home page's address", () => {
    const nodes = siteNodes("Calendars for imagined worlds", SITE)

    expect(nodes.map((node) => node["@type"])).toEqual(["WebSite", "WebApplication"])
    for (const node of nodes) expect(node).toMatchObject({ url: `${SITE}/`, name: "TTTools" })
    expect(nodes[1]!.description).toBe("Calendars for imagined worlds")
  })
})

describe("calendarNode", () => {
  it("names the author by their public name", () => {
    expect(calendarNode(annals, SITE).author).toEqual({ "@type": "Person", name: "Mira" })
  })

  it("has no author without a public name or a world", () => {
    expect(calendarNode(unsigned, SITE).author).toBeUndefined()
    expect(calendarNode({ ...annals, world: undefined }, SITE).author).toBeUndefined()
  })
})

describe("calendarNodes", () => {
  it("describes the calendar, then its place under Explore", () => {
    const [work, breadcrumb] = JSON.parse(jsonLdDocument(calendarNodes(annals, "Explore", SITE)))[
      "@graph"
    ]

    expect(work).toMatchObject({ "@type": "CreativeWork", name: "Annals of Vel" })
    expect(breadcrumb).toEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Explore", item: `${SITE}/explore` },
        { "@type": "ListItem", position: 2, name: "Annals of Vel" }
      ]
    })
  })
})

describe("exploreNodes", () => {
  it("lists the calendars in the page's order, from position 1", () => {
    const [page] = exploreNodes("Explore worlds", [annals, unsigned], SITE)

    expect(page).toMatchObject({
      "@type": "CollectionPage",
      url: `${SITE}/explore`,
      name: "Explore worlds",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: [
          { position: 1, item: { name: "Annals of Vel" } },
          { position: 2, item: { name: "Tides" } }
        ]
      }
    })
  })

  it("has an empty list while no calendar is shared", () => {
    expect(exploreNodes("Explore worlds", [], SITE)[0]!.mainEntity).toEqual({
      "@type": "ItemList",
      itemListElement: []
    })
  })
})
