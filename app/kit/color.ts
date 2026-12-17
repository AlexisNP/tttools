/** Colour maths for the design kit: WCAG contrast, and CSS colours read back as numbers */

/** Red, green and blue from 0 to 255, alpha from 0 to 1 */
export type Rgba = [number, number, number, number]

function channel(value: number): number {
  const c = value / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** WCAG 2.x relative luminance of an opaque colour */
export function relativeLuminance([r, g, b]: Rgba | [number, number, number]): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** A translucent colour as it shows over an opaque one */
export function blend(top: Rgba, bottom: Rgba): Rgba {
  const a = top[3]
  return [
    top[0] * a + bottom[0] * (1 - a),
    top[1] * a + bottom[1] * (1 - a),
    top[2] * a + bottom[2] * (1 - a),
    1
  ]
}

/** WCAG 2.x contrast ratio, from 1 to 21, rounded to 2 decimals; the order does not matter */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const top = a[3] < 1 ? blend(a, b) : a
  const [light, dark] = [relativeLuminance(top), relativeLuminance(b)].sort((x, y) => y - x)
  return Math.round(((light! + 0.05) / (dark! + 0.05)) * 100) / 100
}

let context: CanvasRenderingContext2D | null | undefined

/**
 * Any CSS colour the browser knows (hsl, oklch, color-mix…) as numbers, by painting it on a
 * one-pixel canvas. Browser only.
 */
export function cssColorToRgba(color: string): Rgba {
  context ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!context) return [0, 0, 0, 1]

  context.clearRect(0, 0, 1, 1)
  context.fillStyle = "#000"
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
  return [r!, g!, b!, a! / 255]
}

/** `#rrggbb` of an opaque colour */
export function toHex([r, g, b]: Rgba): string {
  return `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`
}

/**
 * The colour a custom property gives inside `element`, `var()` chains resolved: a hidden probe
 * takes it as its text colour, which the browser computes.
 */
export function resolvedColor(element: Element, property: string): Rgba {
  const probe = document.createElement("span")
  probe.style.display = "none"
  probe.style.color = `var(${property})`
  element.appendChild(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return cssColorToRgba(color)
}

/** The value of a custom property inside `element`, as written */
export function resolvedValue(element: Element, property: string): string {
  return getComputedStyle(element).getPropertyValue(property).trim()
}
