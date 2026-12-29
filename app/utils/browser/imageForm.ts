/**
 * An image as a form holds it until saved: the stored one, a new image not sent yet (shrunk
 * already), or none. A new image has no preview URL here: the input makes one while shown
 * (`useImageInput`), since a form's tabs unmount it and the URL must then be revoked.
 */
export type FormImage =
  { kind: "stored"; path: string } | { kind: "new"; blob: Blob } | { kind: "none" }

/** The image of a world or a character as loaded, for the form */
export function toFormImage(path: string | null | undefined): FormImage {
  return path ? { kind: "stored", path } : { kind: "none" }
}

/**
 * What saving does with the image, from the stored path and the edited image: send a new
 * image, remove the stored one, or leave it as it is
 */
export function imageChange(
  stored: string | null | undefined,
  image: FormImage
): "upload" | "remove" | "keep" {
  if (image.kind === "new") return "upload"
  if (image.kind === "none" && stored) return "remove"
  return "keep"
}

/** Sends the image change, if any, to the image's own route */
export async function saveImage(
  url: string,
  field: string,
  stored: string | null | undefined,
  image: FormImage
) {
  const change = imageChange(stored, image)
  if (change === "remove") await $fetch(url, { method: "DELETE" })
  if (change === "upload" && image.kind === "new") {
    const body = new FormData()
    body.append(field, image.blob, field)
    await $fetch(url, { method: "POST", body })
  }
}

/** A size inside max × max with the same ratio, never larger than the original */
export function fitImageSize(
  width: number,
  height: number,
  max: number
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
 * The image shrunk to fit `max` × `max` and encoded as WebP, or as JPEG where the
 * browser cannot encode WebP (it then gives a PNG instead, far heavier). Shrinking here keeps the
 * cards of `/my` light, since storage image transforms are a paid feature in production. Throws
 * on a file the browser cannot read as an image.
 */
export async function prepareImage(file: File, max: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const { width, height } = fitImageSize(bitmap.width, bitmap.height, max)

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) throw new Error("image_canvas")
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const webp = await canvasBlob(canvas, "image/webp")
  if (webp?.type === "image/webp") return webp
  const jpeg = await canvasBlob(canvas, "image/jpeg")
  if (!jpeg) throw new Error("image_encoding")
  return jpeg
}
