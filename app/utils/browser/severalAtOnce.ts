export async function severalAtOnce<Item>(
  items: Item[],
  limit: number,
  run: (item: Item) => Promise<unknown>
): Promise<void> {
  const queue = items.values()
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (const item of queue) await run(item)
    })
  )
}
