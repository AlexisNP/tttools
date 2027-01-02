<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhCircleNotch } from "@phosphor-icons/vue"
import {
  RELATIONSHIPS_MAX,
  RELATIONSHIP_NAME_MAX,
  type Relationship,
  type RelationshipTarget
} from "@@/models/Relationships"
import {
  isValidFormRelationship,
  targetName,
  toFormRelationship,
  toRelationship,
  type TargetKind
} from "~/utils/character/relationshipForm"
import { itemKey } from "~/utils/character/relationshipMap"
import { isLimitReached } from "~/utils/errors/errorIssues"

const { source, relationship, target } = defineProps<{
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
  cancel: []
}>()

const isSaving = defineModel<boolean>("isSaving", { default: false })

const id = useId()
const { t } = useI18n()
const { tellIfBanned } = useAccountBan()

const form = ref(toFormRelationship(relationship, target))
const excluded = computed(() => new Set([itemKey({ type: "character", id: source.id })]))

const WORDINGS = {
  character: { label: "isTo", example: "exampleTo" },
  category: { label: "isIn", example: "exampleIn" },
  event: { label: "isDuring", example: "exampleDuring" }
} as const

const wording = computed(() => {
  const { target } = form.value
  if (!target) return null
  const { label, example } = WORDINGS[target.type]
  return {
    label: t(`entity.character.relationship.form.${label}`, {
      source: source.name,
      target: targetName(target)
    }),
    example: t(`entity.character.relationship.form.${example}`)
  }
})

const nameField = useTemplateRef<ComponentPublicInstance>("nameField")
async function focusName() {
  await nextTick()
  ;(nameField.value?.$el as HTMLElement | undefined)?.focus()
}
watch(
  () => form.value.target,
  (target) => {
    if (target) void focusName()
  }
)
const targetField = useTemplateRef<{ focus: () => void }>("targetField")
onMounted(() => (form.value.target ? focusName() : targetField.value?.focus()))

const error = ref<string>()
const canSave = computed(() => isValidFormRelationship(form.value) && !isSaving.value)

async function submit() {
  if (!isValidFormRelationship(form.value) || isSaving.value) return
  isSaving.value = true
  error.value = undefined
  const body = toRelationship(form.value)
  const { data, error: failure } = await tryCatch(
    relationship
      ? $fetch<Relationship>(`/api/characters/relationships/${relationship.id}`, {
          method: "PATCH",
          body
        })
      : $fetch<Relationship>(`/api/characters/${source.id}/relationships`, {
          method: "POST",
          body
        })
  )
  isSaving.value = false
  if (!failure) return emit("saved", data)
  if (tellIfBanned(failure)) return
  error.value = isLimitReached(failure)
    ? t("entity.character.relationship.full", { max: RELATIONSHIPS_MAX })
    : t("entity.character.relationship.saveError")
}
</script>

<template>
  <form
    class="grid grid-cols-1 gap-5"
    data-testid="character-relationship-form"
    @submit.prevent="submit"
  >
    <CharacterInputRelationshipTarget
      ref="targetField"
      v-model="form.target"
      :targets
      :world-id
      :excluded
      :start-kind
      :has-failed
      @retry="emit('retry')"
    />

    <div v-if="wording" class="grid grid-cols-1 gap-2">
      <UiLabel :for="`${id}-name`" class="leading-snug wrap-anywhere">{{ wording.label }}</UiLabel>
      <UiInput
        :id="`${id}-name`"
        ref="nameField"
        v-model="form.name"
        required
        autocomplete="off"
        :maxlength="RELATIONSHIP_NAME_MAX"
        :aria-describedby="`${id}-example`"
        data-testid="character-relationship-field"
      />
      <p :id="`${id}-example`" class="text-caption text-muted-foreground">
        {{ wording.example }}
      </p>
    </div>

    <div v-if="wording" class="grid grid-cols-1 gap-2">
      <UiLabel :for="`${id}-color`">{{ $t("entity.character.relationship.form.color") }}</UiLabel>
      <InputColor :id="`${id}-color`" v-model="form.color" theme="subtle" clearable />
    </div>

    <div class="flex items-start gap-3">
      <UiSwitch
        :id="`${id}-hidden`"
        v-model="form.hidden"
        class="mt-0.5"
        :aria-describedby="`${id}-hidden-hint`"
        data-testid="character-relationship-hidden"
      />
      <div class="grid gap-1">
        <UiLabel :for="`${id}-hidden`" class="leading-snug">
          {{ $t("entity.character.relationship.hide") }}
        </UiLabel>
        <p :id="`${id}-hidden-hint`" class="text-caption text-muted-foreground">
          {{ $t("entity.character.relationship.form.hideHint") }}
        </p>
      </div>
    </div>

    <FieldError v-if="error" role="alert" data-testid="character-relationship-error">
      {{ error }}
    </FieldError>

    <footer class="flex justify-end gap-2">
      <UiButton
        type="button"
        size="sm"
        variant="outline"
        :disabled="isSaving"
        data-testid="character-relationship-cancel"
        @click="emit('cancel')"
      >
        {{ $t("ui.action.cancel") }}
      </UiButton>
      <UiButton size="sm" :disabled="!canSave" data-testid="character-relationship-save">
        <PhCircleNotch v-if="isSaving" size="18" class="animate-spin" />
        {{ $t("ui.action.save") }}
      </UiButton>
    </footer>
  </form>
</template>
