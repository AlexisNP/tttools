<script lang="ts" setup>
import { PhX } from "@phosphor-icons/vue"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import type { TargetKind } from "~/utils/character/relationshipForm"

defineProps<{
  open: boolean
  source: { id: number; name: string }
  relationship: Relationship | null
  target?: RelationshipTarget | null
  targets?: RelationshipTarget[]
  worldId?: number
  startKind?: TargetKind
  hasFailed?: boolean
}>()

const emit = defineEmits<{
  saved: [relationship: Relationship]
  retry: []
  close: []
  closed: []
}>()

const isSaving = ref(false)

function close() {
  if (!isSaving.value) emit("close")
}

function handleClosed(event: Event) {
  event.preventDefault()
  emit("closed")
}
</script>

<template>
  <UiAlertDialog :open>
    <UiAlertDialogContent
      class="max-w-lg grid-cols-1 gap-5"
      @escape-key-down="close"
      @close-auto-focus="handleClosed"
    >
      <UiAlertDialogTitle class="pr-10 text-2xl">
        {{ $t(`entity.character.relationship.${relationship ? "editTitle" : "add"}`) }}
      </UiAlertDialogTitle>
      <UiAlertDialogDescription class="sr-only">
        {{ $t("entity.character.relationship.form.help", { name: source.name }) }}
      </UiAlertDialogDescription>

      <UiButton
        type="button"
        size="icon"
        variant="ghost"
        class="absolute top-4 right-4"
        :title="$t('ui.action.close')"
        :aria-label="$t('ui.action.close')"
        @click="close"
      >
        <PhX size="20" />
      </UiButton>

      <CharacterFormRelationship
        v-model:is-saving="isSaving"
        :source
        :relationship
        :target
        :targets
        :world-id
        :start-kind
        :has-failed
        @saved="(saved) => emit('saved', saved)"
        @retry="emit('retry')"
        @cancel="close"
      />
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
