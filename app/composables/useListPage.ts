export function useListPage(total: () => number, size: number): Ref<number> {
  const route = useRoute()
  const router = useRouter()

  const lastPage = computed(() => Math.max(1, Math.ceil(total() / size)))
  const page = ref(pageInAddress())

  function pageInAddress() {
    const value = Number(route.query.page)
    return Number.isInteger(value) && value > 0 ? Math.min(value, lastPage.value) : 1
  }

  function showPageInAddress() {
    const shown = page.value > 1 ? String(page.value) : undefined
    if (route.query.page !== shown) router.replace({ query: { ...route.query, page: shown } })
  }

  watch(lastPage, (last) => {
    if (page.value > last) page.value = last
  })
  watch(page, showPageInAddress)
  onMounted(showPageInAddress)

  return page
}
