import type { MapItem } from "@@/models/RelationshipMaps"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

export type MapSavingState = "idle" | "saving" | "saved" | "failed"

const DELAY = 800

export function useMapSaving(mapId: number, items: Readonly<Ref<MapItem[]>>) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { tellIfBanned } = useAccountBan()

  const state = ref<MapSavingState>("idle")
  let isDirty = false
  let isSending = false
  let hasLeft = false

  function send() {
    isDirty = false
    return tryCatch(
      $fetch<unknown>(`/api/maps/${mapId}/items`, {
        method: "PUT",
        keepalive: true,
        body: {
          items: items.value.map(({ target: { type, id }, x, y }) => ({
            target: { type, id },
            x,
            y
          }))
        }
      })
    )
  }

  async function save() {
    if (isSending || !isDirty) return
    isSending = true
    state.value = "saving"
    const { error } = await send()
    isSending = false

    if (error) {
      isDirty = true
      state.value = "failed"
      if (!tellIfBanned(error) && hasLeft) {
        toast({
          title: t("entity.map.saveError"),
          variant: "destructive",
          duration: ToastLifetime.MEDIUM
        })
      }
      return
    }
    if (!isDirty) state.value = "saved"
    else if (!isPending.value) await save()
  }

  const { start, stop, isPending } = useTimeoutFn(save, DELAY, { immediate: false })

  watch(items, () => {
    isDirty = true
    state.value = "saving"
    start()
  })

  function retry() {
    stop()
    return save()
  }

  function discard() {
    stop()
    isDirty = false
  }

  onBeforeUnmount(() => {
    hasLeft = true
    void retry()
  })
  useEventListener("pagehide", () => {
    if (isDirty) void send()
  })
  useEventListener("beforeunload", (event) => {
    if (state.value === "failed") event.preventDefault()
  })

  return { state: readonly(state), retry, discard }
}
