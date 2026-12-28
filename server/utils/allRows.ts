interface RowsPage<T> {
  data: T[] | null
  error: unknown
  count: number | null
}

export async function allRows<T>(
  readPage: (from: number, to: number) => PromiseLike<RowsPage<T>>,
  pageSize = 1000
): Promise<T[]> {
  const rows: T[] = []
  let total: number
  do {
    const { data, error, count } = await readPage(rows.length, rows.length + pageSize - 1)
    if (error) throw unknownError()
    if (!data?.length) break
    rows.push(...data)
    total = count ?? 0
  } while (rows.length < total)
  return rows
}
