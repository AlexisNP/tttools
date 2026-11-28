<script lang="ts" setup>
const open = defineModel<boolean>("open", { default: false })

const { auth } = useSupabaseClient()
const profileUrl: string = `${useRequestURL().origin}/my/`

const email = ref<string>("")
const sending = ref<boolean>(false)
const sent = ref<boolean>(false)
const errorMessage = ref<string | null>(null)

watch(open, (isOpen) => {
  if (isOpen) {
    sent.value = false
    errorMessage.value = null
  }
})

async function handleEmailLogin() {
  if (!email.value) return

  sending.value = true
  errorMessage.value = null

  const { error } = await auth.signInWithOtp({
    email: email.value,
    options: { emailRedirectTo: profileUrl }
  })

  sending.value = false

  if (error) {
    errorMessage.value = error.message
    return
  }

  sent.value = true
}
</script>

<template>
  <UiDialog v-model:open="open">
    <UiDialogContent class="max-w-sm">
      <UiDialogHeader>
        <UiDialogTitle>{{ $t("ui.emailLogin.title") }}</UiDialogTitle>
        <UiDialogDescription>{{ $t("ui.emailLogin.description") }}</UiDialogDescription>
      </UiDialogHeader>

      <p v-if="sent" class="text-sm text-emerald-600">
        {{ $t("ui.emailLogin.sent") }}
      </p>

      <form v-else class="flex flex-col gap-3" @submit.prevent="handleEmailLogin">
        <UiInput
          v-model="email"
          type="email"
          required
          autocomplete="email"
          :placeholder="$t('ui.emailLogin.placeholder')"
        />
        <p v-if="errorMessage" class="text-xs text-destructive">
          {{ errorMessage }}
        </p>
        <UiButton type="submit" :disabled="sending">
          {{ $t("ui.emailLogin.submit") }}
        </UiButton>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
