<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhCircleNotch } from "@phosphor-icons/vue"
import {
  SECTION_CONTENT_MAX,
  SECTION_TITLE_MAX,
  type CharacterSectionRequest
} from "@@/models/Characters"
import { isSectionTooLong } from "~/utils/character/characterForm"

const { isSaving = false, error = undefined } = defineProps<{
  isSaving?: boolean
  error?: string
}>()

const emit = defineEmits<{ save: []; cancel: [] }>()

const section = defineModel<CharacterSectionRequest>({ required: true })

const id = useId()
const titleField = useTemplateRef<ComponentPublicInstance>("titleField")
const isTooLong = computed(() => isSectionTooLong(section.value))
const canSave = computed(() => !!section.value.title.trim() && !isTooLong.value && !isSaving)

const focus = () => (titleField.value?.$el as HTMLElement | undefined)?.focus()
onMounted(focus)
defineExpose({ focus })
</script>

<template>
  <form
    class="grid gap-4 rounded-lg border bg-card p-4 sm:p-5"
    data-testid="character-section-form"
    @submit.prevent="canSave && emit('save')"
  >
    <InputTitleField
      ref="titleField"
      v-model="section.title"
      required
      :maxlength="SECTION_TITLE_MAX"
      :placeholder="$t('entity.character.section.title')"
      :aria-label="$t('entity.character.section.title')"
      data-testid="character-section-title"
    />

    <div class="grid gap-2">
      <span :id="`${id}-text`" class="sr-only">{{ $t("entity.character.section.text") }}</span>
      <InputEditor
        v-model="section.content"
        links
        class="[&_.ProseMirror]:min-h-40"
        :labelledby="`${id}-text`"
        :invalid="isTooLong"
        :describedby="isTooLong ? `${id}-too-long` : undefined"
      />
      <FieldError v-if="isTooLong" :id="`${id}-too-long`" data-testid="character-section-too-long">
        {{ $t("entity.character.section.tooLong", { max: SECTION_CONTENT_MAX }) }}
      </FieldError>
    </div>

    <FieldError v-if="error" role="alert" data-testid="character-section-error">
      {{ error }}
    </FieldError>

    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div class="flex items-center gap-2.5">
        <UiSwitch
          :id="`${id}-hidden`"
          v-model="section.hidden"
          data-testid="character-section-hidden"
        />
        <UiLabel :for="`${id}-hidden`" class="font-normal">
          {{ $t("entity.character.section.private") }}
        </UiLabel>
      </div>
      <div class="ml-auto flex gap-2">
        <UiButton
          type="button"
          size="sm"
          variant="outline"
          :disabled="isSaving"
          data-testid="character-section-cancel"
          @click="emit('cancel')"
        >
          {{ $t("ui.action.cancel") }}
        </UiButton>
        <UiButton size="sm" :disabled="!canSave" data-testid="character-section-save">
          <PhCircleNotch v-if="isSaving" size="18" class="animate-spin" />
          {{ $t("ui.action.save") }}
        </UiButton>
      </div>
    </div>
  </form>
</template>
