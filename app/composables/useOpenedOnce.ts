export function useOpenedOnce(isOpen: Ref<boolean>): Readonly<Ref<boolean>> {
  const hasOpened = ref(isOpen.value)
  watch(isOpen, (open) => {
    if (open) hasOpened.value = true
  })
  return hasOpened
}
