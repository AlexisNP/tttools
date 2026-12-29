<script lang="ts" setup>
import { PhCircleNotch, PhImage, PhTrash } from "@phosphor-icons/vue"
import { CHARACTER_PORTRAIT_MAX_SIDE, characterPortraitIssues } from "@@/models/Characters"
import type { FormImage } from "~/utils/browser/imageForm"

const portrait = defineModel<FormImage>({ required: true })

const fileInput = useTemplateRef<HTMLInputElement>("fileInput")
const { previewUrl, isPreparing, error, handleFile, remove } = useImageInput(portrait, {
  maxSide: CHARACTER_PORTRAIT_MAX_SIDE,
  issues: characterPortraitIssues
})
const shown = computed(() =>
  portrait.value.kind === "stored" ? portrait.value.path : previewUrl.value
)

const { t } = useI18n()
const label = computed(() => {
  if (isPreparing.value) return t("entity.character.portrait.preparing")
  return t(`entity.character.portrait.${portrait.value.kind === "none" ? "add" : "change"}`)
})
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
