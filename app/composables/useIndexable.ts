export function useIndexable(path: () => string | null) {
  const { indexable, siteUrl } = useRuntimeConfig().public
  useHead(() => {
    const canonical = path()
    if (canonical === null) return {}
    return {
      link: [{ rel: "canonical", href: siteHref(canonical, siteUrl) }],
      meta: indexable ? [{ name: "robots", content: "index, follow" }] : []
    }
  })
}
