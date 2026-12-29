interface Listed {
  id?: number
  isMain?: boolean
}

export function mainFirst<T extends Listed>(calendars: T[]): T[] {
  return calendars.toSorted(
    (a, b) => Number(!!b.isMain) - Number(!!a.isMain) || (a.id ?? 0) - (b.id ?? 0)
  )
}

export function nextMainCalendar<T extends Listed>(calendars: T[], deleted: T): T | undefined {
  if (!deleted.isMain) return undefined
  return mainFirst(calendars.filter(({ id }) => id !== deleted.id))[0]
}
