import type { Calendar } from "@@/models/CalendarConfig"

type JsonLdValue = string | number | JsonLdNode | JsonLdValue[] | undefined

export interface JsonLdNode {
  "@type": string
  [property: string]: JsonLdValue
}

export type DescribedCalendar = Pick<Calendar, "shortId" | "name" | "world">

const SITE_NAME = "TTTools"

export function siteHref(path: string, siteUrl: string): string {
  return new URL(path, siteUrl).href
}

export function calendarPath(shortId: string | undefined): string {
  return `/calendars/${encodeURIComponent(shortId ?? "")}`
}

export function characterPath(shortId: string): string {
  return `/characters/${encodeURIComponent(shortId)}`
}

export function jsonLdDocument(nodes: JsonLdNode[]): string {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes })
}

export function siteNodes(description: string, siteUrl: string): JsonLdNode[] {
  const url = siteHref("/", siteUrl)
  return [
    { "@type": "WebSite", "@id": `${url}#website`, url, name: SITE_NAME, inLanguage: ["en", "fr"] },
    {
      "@type": "WebApplication",
      "@id": `${url}#app`,
      url,
      name: SITE_NAME,
      description,
      applicationCategory: "GameApplication",
      inLanguage: ["en", "fr"]
    }
  ]
}

export function calendarNode(calendar: DescribedCalendar, siteUrl: string): JsonLdNode {
  const url = siteHref(calendarPath(calendar.shortId), siteUrl)
  const authorName = calendar.world?.authorName
  return {
    "@type": "CreativeWork",
    "@id": url,
    url,
    name: calendar.name,
    author: authorName ? { "@type": "Person", name: authorName } : undefined
  }
}

export function calendarNodes(
  calendar: DescribedCalendar,
  exploreLabel: string,
  siteUrl: string
): JsonLdNode[] {
  return [
    calendarNode(calendar, siteUrl),
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: exploreLabel,
          item: siteHref("/explore", siteUrl)
        },
        { "@type": "ListItem", position: 2, name: calendar.name }
      ]
    }
  ]
}

export function exploreNodes(
  title: string,
  calendars: DescribedCalendar[],
  siteUrl: string
): JsonLdNode[] {
  const url = siteHref("/explore", siteUrl)
  return [
    {
      "@type": "CollectionPage",
      "@id": url,
      url,
      name: title,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: calendars.map((calendar, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: calendarNode(calendar, siteUrl)
        }))
      }
    }
  ]
}
