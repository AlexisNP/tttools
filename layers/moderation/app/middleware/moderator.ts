import { canModerate } from "@@/models/Moderation"

export default defineNuxtRouteMiddleware(() => {
  const user = useSupabaseUser()

  if (!user.value || !canModerate(user.value.user_role as string | undefined)) {
    return createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
  }
})
