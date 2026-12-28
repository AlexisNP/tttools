<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"

const { open, url } = defineProps<{
  open: boolean
  title: string
  text: string
  url: string
}>()

const emit = defineEmits<{ deleted: []; close: []; closed: [] }>()

const { t } = useI18n()

const isLoading = ref(false)
const hasError = ref(false)
watch(
  () => open,
  () => {
    hasError.value = false
  }
)

function close() {
  if (!isLoading.value) emit("close")
}

async function submit() {
  if (isLoading.value) return
  isLoading.value = true
  hasError.value = false
  const { error } = await tryCatch($fetch<unknown>(url, { method: "DELETE" }))
  isLoading.value = false
  if (error) hasError.value = true
  else emit("deleted")
}

function handleClosed(event: Event) {
  event.preventDefault()
  emit("closed")
}
</script>

<template>
  <UiAlertDialog :open>
    <UiAlertDialogContent
      class="max-w-lg"
      @escape-key-down="close"
      @close-auto-focus="handleClosed"
    >
      <UiAlertDialogTitle>{{ title }}</UiAlertDialogTitle>
      <UiAlertDialogDescription class="wrap-anywhere">{{ text }}</UiAlertDialogDescription>
      <FieldError v-if="hasError" role="alert">{{ t("entity.character.deleteError") }}</FieldError>
      <form
        class="flex flex-wrap justify-between gap-2"
        data-testid="character-delete-dialog"
        @submit.prevent="submit"
      >
        <UiButton type="button" size="sm" variant="outline" :disabled="isLoading" @click="close">
          {{ $t("ui.action.cancel") }}
        </UiButton>
        <UiButton
          size="sm"
          variant="destructive"
          :disabled="isLoading"
          data-testid="character-delete-confirm"
        >
          <PhCircleNotch v-if="isLoading" size="18" class="animate-spin" />
          {{ title }}
        </UiButton>
      </form>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
