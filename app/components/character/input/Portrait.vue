<script lang="ts" setup>
import { PhCircleNotch, PhImage, PhTrash } from "@phosphor-icons/vue"
import { characterPortraitIssues, type CharacterPortraitIssue } from "@@/models/Characters"
import { preparePortrait } from "~/utils/characterForm"
import type { FormBanner } from "~/utils/worldBannerForm"

const portrait = defineModel<FormBanner>({ required: true })

const fileInput = useTemplateRef<HTMLInputElement>("fileInput")
const newBlob = computed(() => (portrait.value.kind === "new" ? portrait.value.blob : undefined))
const previewUrl = useObjectUrl(newBlob)
const shown = computed(() =>
  portrait.value.kind === "stored" ? portrait.value.path : previewUrl.value
)

const { t } = useI18n()
const isPreparing = ref(false)
const label = computed(() => {
  if (isPreparing.value) return t("entity.character.portrait.preparing")
  return t(`entity.character.portrait.${portrait.value.kind === "none" ? "add" : "change"}`)
})
const error = ref<"unreadable" | CharacterPortraitIssue["code"] | null>(null)

async function handleFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ""
  if (!file) return

  error.value = null
  isPreparing.value = true
  const { data: blob, error: unreadable } = await tryCatch(preparePortrait(file))
  isPreparing.value = false
  if (unreadable) {
    error.value = "unreadable"
    return
  }
  const issue = characterPortraitIssues(blob)[0]
  if (issue) error.value = issue.code
  else portrait.value = { kind: "new", blob }
}

function remove() {
  error.value = null
  portrait.value = { kind: "none" }
}
</script>

<template>
  <div class="grid grid-cols-[6rem_minmax(0,1fr)] gap-4 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-6">
    <CharacterPortrait :image="shown" />

    <div class="grid content-between gap-3">
      <slot />

      <div class="grid gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <UiButton
            type="button"
            size="sm"
            variant="outline"
            class="h-auto min-h-9 whitespace-normal"
            :disabled="isPreparing"
            :aria-label="label"
            data-testid="character-portrait-choose"
            @click="fileInput?.click()"
          >
            <PhCircleNotch v-if="isPreparing" size="16" class="animate-spin" />
            <PhImage v-else size="16" />
            <template v-if="isPreparing || portrait.kind === 'none'">{{ label }}</template>
            <template v-else>
              <span class="max-sm:hidden">{{ label }}</span>
              <span class="sm:hidden">{{ $t("entity.character.portrait.changeShort") }}</span>
            </template>
          </UiButton>
          <UiButton
            v-if="portrait.kind !== 'none'"
            type="button"
            size="icon-sm"
            variant="destructive"
            :aria-label="$t('entity.character.portrait.remove')"
            :title="$t('entity.character.portrait.remove')"
            :disabled="isPreparing"
            data-testid="character-portrait-remove"
            @click="remove"
          >
            <PhTrash size="16" />
          </UiButton>
          <input
            ref="fileInput"
            type="file"
            accept="image/*"
            class="hidden"
            data-testid="character-portrait-file"
            @change="handleFile"
          />
        </div>
        <FieldError v-if="error" role="alert" data-testid="character-portrait-error">
          {{ $t(`entity.character.portrait.errors.${error}`) }}
        </FieldError>
      </div>
    </div>
  </div>
</template>
