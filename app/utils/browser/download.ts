/** How long the browser has to start a download before its file is let go */
const DOWNLOAD_URL_LIFETIME = 10_000

/** Has the browser download `blob` as `fileName` */
export function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  // In the page, as Firefox only follows links that are
  document.body.append(link)
  link.click()
  link.remove()
  // Not at once: some browsers read the file after the click
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME)
}
