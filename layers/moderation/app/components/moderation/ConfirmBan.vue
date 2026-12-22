<script setup lang="ts">
import { PhCircleNotch } from "@phosphor-icons/vue"
import { richTextLength } from "@@/models/Moderation"
import type { FormBan } from "../../utils/banForm"

const { name, form, sending } = defineProps<{
  name: string | undefined
  form: FormBan
  sending: boolean
}>()
const emit = defineEmits<{ confirm: [] }>()

const open = defineModel<boolean>("open", { required: true })

function setOpen(value: boolean) {
  if (!sending) open.value = value
}
</script>

<template>
  <UiAlertDialog :open @update:open="setOpen">
    <UiAlertDialogContent class="max-w-xl"
      ><div class="grid min-w-0 gap-4" data-testid="ban-confirm-dialog">
        <UiAlertDialogTitle class="wrap-anywhere">
          {{ $t("admin.account.confirm.title", { name }) }}
        </UiAlertDialogTitle>
        <UiAlertDialogDescription class="text-base text-foreground">
          {{ $t("admin.account.confirm.text") }}
        </UiAlertDialogDescription>

        <ModerationBanReasons :reasons="form.reasons" />
        <RichText
          v-if="richTextLength(form.note)"
          class="content border-l-2 border-border pl-3 text-sm wrap-anywhere"
          :html="form.note"
        />
        <p class="text-caption text-muted-foreground">{{ $t("admin.account.confirm.read") }}</p>

        <footer class="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
          <UiAlertDialogCancel class="mt-0" :disabled="sending" data-testid="ban-confirm-back">
            {{ $t("admin.account.confirm.back") }}
          </UiAlertDialogCancel>
          <UiButton
            type="button"
            variant="destructive"
            class="gap-2"
            :disabled="sending"
            data-testid="ban-confirm"
            @click="emit('confirm')"
          >
            <PhCircleNotch v-if="sending" size="18" class="animate-spin" aria-hidden="true" />
            {{ $t("admin.account.confirm.ban") }}
          </UiButton>
        </footer>
      </div></UiAlertDialogContent
    >
  </UiAlertDialog>
</template>
