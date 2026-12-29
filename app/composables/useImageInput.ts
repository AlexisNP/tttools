import type { ImageIssue } from "@@/models/Image"
import { prepareImage, type FormImage } from "~/utils/browser/imageForm"

export function useImageInput(
  image: Ref<FormImage>,
  { maxSide, issues }: { maxSide: number; issues: (file: Blob) => ImageIssue[] }
) {
  /** The new image's preview, revoked when it changes or the input unmounts */
  const newBlob = computed(() => (image.value.kind === "new" ? image.value.blob : undefined))
  const previewUrl = useObjectUrl(newBlob)

  const isPreparing = ref(false)
  const error = ref<"unreadable" | ImageIssue["code"] | null>(null)

  async function handleFile(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    // Picking the same file again must fire `change` again
    input.value = ""
    if (!file) return

    error.value = null
    isPreparing.value = true
    const { data: blob, error: unreadable } = await tryCatch(prepareImage(file, maxSide))
    isPreparing.value = false
    if (unreadable) {
      error.value = "unreadable"
      return
    }
    // The shrunk image is what is sent: check it, not the original
    const issue = issues(blob)[0]
    if (issue) error.value = issue.code
    else image.value = { kind: "new", blob }
  }

  function remove() {
    error.value = null
    image.value = { kind: "none" }
  }

  return { previewUrl, isPreparing, error, handleFile, remove }
}
