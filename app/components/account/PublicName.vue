<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import type { APIError } from "@@/models/Errors"
import type { OwnProfile, ProfileIssue } from "@@/models/Profile"
import { textLink } from "@/lib/interactive"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import {
  formProfileIssues,
  isValidFormProfile,
  toFormProfile,
  toProfile
} from "~/utils/profileForm"

const { profile } = defineProps<{ profile: OwnProfile }>()
const emit = defineEmits<{ saved: [profile: OwnProfile] }>()

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()
const user = useSupabaseUser()

const id = useId()
const input = useTemplateRef<{ $el: HTMLInputElement }>("input")
const form = ref(toFormProfile(profile))
const isSaving = ref(false)
const showIssues = ref(false)
const isNameRemoved = ref(false)

const issueCode = computed<ProfileIssue["code"] | undefined>(() => {
  if (isNameRemoved.value) return "name_removed"
  return showIssues.value ? formProfileIssues(form.value)[0]?.code : undefined
})

watch(
  () => form.value.name,
  () => {
    isNameRemoved.value = false
  }
)

async function handleSubmit() {
  if (isSaving.value) return
  showIssues.value = true
  if (!isValidFormProfile(form.value)) {
    input.value?.$el.focus()
    return
  }

  isSaving.value = true
  const { data, error } = await tryCatch(
    $fetch<OwnProfile>("/api/account/profile", { method: "PATCH", body: toProfile(form.value) })
  )
  isSaving.value = false

  if (error) {
    if (tellIfBanned(error)) return
    const issues = (error as { data?: APIError }).data?.data?.errors
    if (issues?.some(({ code }) => code === "name_removed")) {
      isNameRemoved.value = true
      input.value?.$el.focus()
      return
    }
    toast({ title: t("account.failed"), variant: "destructive", duration: ToastLifetime.LONG })
    return
  }
  showIssues.value = false
  form.value = toFormProfile(data)
  toast({
    title: t("account.publicName.saved"),
    variant: "success",
    duration: ToastLifetime.SHORT
  })
  emit("saved", data)
}
</script>

<template>
  <section
    id="public-name"
    :aria-labelledby="`${id}-title`"
    class="grid gap-4 rounded-lg border border-border bg-card p-4 md:p-7"
    data-testid="public-name"
  >
    <Heading :id="`${id}-title`" level="h2">{{ $t("account.publicName.title") }}</Heading>
    <p class="max-w-prose">{{ $t("account.publicName.text") }}</p>

    <WarningNote
      v-if="profile.nameRemoved"
      tone="destructive"
      class="max-w-prose"
      data-testid="public-name-removed"
    >
      <i18n-t keypath="account.publicName.removed" tag="p" scope="global">
        <template #rules>
          <NuxtLink to="/rules" :class="textLink">{{ $t("report.rules") }}</NuxtLink>
        </template>
      </i18n-t>
    </WarningNote>

    <form class="grid gap-4" novalidate @submit.prevent="handleSubmit">
      <div class="grid max-w-md gap-2">
        <UiLabel :for="`${id}-name`">{{ $t("account.publicName.label") }}</UiLabel>
        <UiInput
          :id="`${id}-name`"
          ref="input"
          v-model="form.name"
          type="text"
          autocomplete="nickname"
          :aria-invalid="issueCode ? true : undefined"
          :aria-describedby="issueCode ? `${id}-error ${id}-hint` : `${id}-hint`"
          data-testid="public-name-input"
        />
        <FieldError v-if="issueCode" :id="`${id}-error`" data-testid="public-name-error">
          {{ $t(`account.publicName.errors.${issueCode}`) }}
        </FieldError>
        <p :id="`${id}-hint`" class="text-caption text-muted-foreground">
          {{ $t("account.publicName.hint") }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-4">
        <UiButton type="submit" class="gap-2" :disabled="isSaving" data-testid="public-name-save">
          <PhCircleNotch v-if="isSaving" size="18" class="animate-spin" aria-hidden="true" />
          {{ $t("account.publicName.save") }}
        </UiButton>
        <NuxtLink
          v-if="profile.name || profile.hasPublicWorld"
          :to="`/users/${user?.sub}`"
          :class="[textLink, 'text-sm']"
          data-testid="public-name-see"
        >
          {{ $t("account.publicName.see") }}
        </NuxtLink>
      </div>
    </form>
  </section>
</template>
