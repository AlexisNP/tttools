import type { AccountDeletion } from "@@/models/Account"

interface AccountDeletionState {
  userId: string | null
  deletion: AccountDeletion | null
}

type DeletionResponse = Pick<AccountDeletionState, "deletion">

export function useAccountDeletion() {
  const user = useSupabaseUser()
  const requestFetch = useRequestFetch()
  const state = useState<AccountDeletionState>("account-deletion", () => ({
    userId: null,
    deletion: null
  }))

  function keep({ deletion }: DeletionResponse): AccountDeletion | null {
    state.value = { userId: user.value?.sub ?? null, deletion }
    return deletion
  }

  async function load(): Promise<AccountDeletion | null> {
    if (state.value.userId === user.value?.sub) return state.value.deletion
    return keep(await requestFetch<DeletionResponse>("/api/account/deletion"))
  }

  async function close(): Promise<AccountDeletion | null> {
    return keep(await $fetch<DeletionResponse>("/api/account/deletion", { method: "POST" }))
  }

  async function restore(): Promise<void> {
    keep(await $fetch<DeletionResponse>("/api/account/deletion", { method: "DELETE" }))
  }

  return { load, keep, close, restore }
}
