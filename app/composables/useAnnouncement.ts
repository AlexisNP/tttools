import type { Announcement } from "@@/models/Announcement"

const KEY = "announcement"

export function useAnnouncement() {
  const { payload } = useNuxtApp()

  const { data, refresh } = useFetch<{ announcement: Announcement | null }>("/api/announcement", {
    key: KEY,
    default: () => payload.data[KEY]
  })

  return { announcement: computed(() => data.value?.announcement ?? null), refresh }
}
