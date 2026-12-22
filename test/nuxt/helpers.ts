import { vi } from "vitest"
import type { Window as HappyDOMWindow } from "happy-dom"

/** Resize the happy-dom window; media queries (and VueUse breakpoints) follow */
export function setWindowWidth(width: number) {
  ;(window as unknown as HappyDOMWindow).happyDOM.setWindowSize({ width, height: 900 })
}

export function byTestId<T extends HTMLElement = HTMLElement>(id: string) {
  return document.body.querySelector<T>(`[data-testid="${id}"]`)
}

export function allByTestId(id: string) {
  return [...document.body.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
}

export function text(element: Element | null | undefined): string {
  return element?.textContent?.replace(/\s+/g, " ").trim() ?? ""
}

/** A file the browser was asked to download */
export interface Download {
  name: string
  blob: Blob
}

/**
 * Records the files the page asks the browser to download (through an object URL and a link
 * clicked), instead of downloading them. Restore with `vi.restoreAllMocks()`.
 */
export function spyDownloads(): Download[] {
  const downloads: Download[] = []
  const blobs = new Map<string, Blob>()
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    const url = `blob:test/${blobs.size}`
    blobs.set(url, blob as Blob)
    return url
  })
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
    // The link clicked, as Vitest records it for the call
    const link = click.mock.contexts.at(-1) as HTMLAnchorElement
    // Only links in the page download, in Firefox
    if (!link.isConnected) throw new Error("A download link must be in the page")
    downloads.push({ name: link.download, blob: blobs.get(link.getAttribute("href")!)! })
  })
  return downloads
}
