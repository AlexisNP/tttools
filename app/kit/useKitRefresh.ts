/**
 * Calls `refresh` once mounted, and again whenever the colours it reads may have changed: the
 * colour mode (a class on <html>) or a theme edit (the `kit:tokens` event).
 */
export function useKitRefresh(refresh: () => void) {
  let observer: MutationObserver | undefined

  onMounted(() => {
    refresh()
    observer = new MutationObserver(refresh)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    window.addEventListener("kit:tokens", refresh)
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    window.removeEventListener("kit:tokens", refresh)
  })
}
