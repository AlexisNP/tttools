export function useLeaveOnSignOut(leave: () => unknown = () => navigateTo("/")) {
  watch(useSupabaseUser(), (user) => {
    if (!user) void leave()
  })
}
