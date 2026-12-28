import { WORLD_BANNER_MAX_SIDE } from "@@/models/World"

/**
 * The banner as the world edit form holds it until saved: the stored one, a new image not sent
 * yet (shrunk already), or none. A new image has no preview URL here: the input makes one while
 * shown (`useObjectUrl`), since the form's tabs unmount it and the URL must then be revoked.
 */
export type FormBanner =
  { kind: "stored"; path: string } | { kind: "new"; blob: Blob } | { kind: "none" }

/** The banner of a world as loaded, for the form */
export function toFormBanner(path: string | null | undefined): FormBanner {
  return path ? { kind: "stored", path } : { kind: "none" }
}

/**
 * What saving does with the banner, from the stored path and the edited banner: send a new
 * image, remove the stored one, or leave it as it is
 */
export function bannerChange(
  stored: string | null | undefined,
  banner: FormBanner
): "upload" | "remove" | "keep" {
  if (banner.kind === "new") return "upload"
  if (banner.kind === "none" && stored) return "remove"
  return "keep"
}

/** A size inside max × max with the same ratio, never larger than the original */
export function fitBannerSize(
  width: number,
  height: number,
  max = WORLD_BANNER_MAX_SIDE
): { width: number; height: number } {
  const scale = Math.min(1, max / width, max / height)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  }
}

/** Encodes a canvas, or null when the browser cannot */
function canvasBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.85))
}

/**
 * The image shrunk to fit `WORLD_BANNER_MAX_SIDE` and encoded as WebP, or as JPEG where the
 * browser cannot encode WebP (it then gives a PNG instead, far heavier). Shrinking here keeps the
 * cards of `/my` light, since storage image transforms are a paid feature in production. Throws
 * on a file the browser cannot read as an image.
 */
export async function prepareWorldBanner(file: File, max = WORLD_BANNER_MAX_SIDE): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const { width, height } = fitBannerSize(bitmap.width, bitmap.height, max)

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) throw new Error("banner_canvas")
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const webp = await canvasBlob(canvas, "image/webp")
  if (webp?.type === "image/webp") return webp
  const jpeg = await canvasBlob(canvas, "image/jpeg")
  if (!jpeg) throw new Error("banner_encoding")
  return jpeg
}
