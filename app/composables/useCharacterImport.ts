const PORTRAITS_AT_ONCE = 4

export interface CharacterImportResult {
  created: number
  failedPortraits: number
  isBanned: boolean
}

export function useCharacterImport() {
  const { tellIfBanned } = useAccountBan()
  const portraits = ref<{ done: number; total: number } | null>(null)
  const isImporting = ref(false)

  useEventListener("beforeunload", (event) => {
    if (isImporting.value) event.preventDefault()
  })

  async function sendPortrait(characterId: number, image: Blob | undefined) {
    if (!image || !(await isReadablePortrait(image))) throw new Error("The portrait is unreadable")
    const body = new FormData()
    body.append("portrait", image, "portrait")
    await $fetch(`/api/characters/${characterId}/portrait`, { method: "POST", body })
  }

  async function sendPortraits(
    toSend: { characterId: number; image: Blob | undefined }[]
  ): Promise<Pick<CharacterImportResult, "failedPortraits" | "isBanned">> {
    const progress = { done: 0, total: toSend.length }
    let sent = 0
    let isBanned = false

    portraits.value = { ...progress }
    await severalAtOnce(toSend, PORTRAITS_AT_ONCE, async ({ characterId, image }) => {
      if (isBanned) return
      const { error } = await tryCatch(sendPortrait(characterId, image))
      if (!error) sent++
      else if (!isBanned) isBanned = tellIfBanned(error)
      progress.done++
      portraits.value = { ...progress }
    })
    return { failedPortraits: toSend.length - sent, isBanned }
  }

  async function importCharacters(
    worldId: number,
    { body, portraits: paths }: ImportPlan,
    images: Map<string, Blob>
  ): Promise<CharacterImportResult> {
    isImporting.value = true
    try {
      const { ids } = await $fetch<{ ids: number[] }>(`/api/worlds/${worldId}/characters`, {
        method: "POST",
        body
      })
      const toSend = ids.flatMap((characterId, index) => {
        const path = paths[index]
        return path ? [{ characterId, image: images.get(path) }] : []
      })
      return {
        created: ids.length,
        ...(toSend.length ? await sendPortraits(toSend) : { failedPortraits: 0, isBanned: false })
      }
    } finally {
      isImporting.value = false
      portraits.value = null
    }
  }

  return { isImporting: readonly(isImporting), portraits: readonly(portraits), importCharacters }
}
