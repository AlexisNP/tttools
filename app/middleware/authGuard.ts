const ACCOUNT_PATH = "/my/account"

export default defineNuxtRouteMiddleware(async (to) => {
  const user = useSupabaseUser()

  if (!user.value) {
    return abortNavigation()
  }

  const { data: deletion } = await tryCatch(useAccountDeletion().load())
  if (deletion && to.path.replace(/\/$/, "") !== ACCOUNT_PATH) {
    return navigateTo(ACCOUNT_PATH)
  }
})
