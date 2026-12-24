export function useStructuredData(nodes: () => JsonLdNode[]) {
  useHead(() => {
    const described = nodes()
    if (!described.length) return {}
    return {
      script: [
        {
          key: "structured-data",
          type: "application/ld+json",
          innerHTML: jsonLdDocument(described)
        }
      ]
    }
  })
}
