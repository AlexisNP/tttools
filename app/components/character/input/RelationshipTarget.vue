<script lang="ts" setup>
import { PhEyeClosed } from "@phosphor-icons/vue"
import type { RelationshipTarget } from "@@/models/Relationships"
import { targetKind, targetName, type TargetKind } from "~/utils/character/relationshipForm"

const { startKind = "characters" } = defineProps<{
  targets?: RelationshipTarget[]
  worldId?: number
  excluded?: Set<string>
  startKind?: TargetKind
  hasFailed?: boolean
}>()

const emit = defineEmits<{ retry: [] }>()

const model = defineModel<RelationshipTarget | null>({ required: true })

const PRIVATE_NOTES = {
  character: "privateCharacter",
  category: "privateCategory",
  event: "privateEvent"
} as const

const id = useId()
const kind = ref(startKind)

async function focusSearch() {
  await nextTick()
  document.getElementById(`${id}-search`)?.focus()
}
defineExpose({ focus: focusSearch })

function change() {
  if (model.value) kind.value = targetKind(model.value)
  model.value = null
  void focusSearch()
}
</script>

<template>
  <div class="grid grid-cols-1 gap-2">
    <template v-if="model">
      <span :id="`${id}-label`" class="text-sm leading-none font-medium">
        {{ $t("entity.character.relationship.form.target") }}
      </span>
      <div
        role="group"
        :aria-labelledby="`${id}-label`"
        class="flex min-h-12 items-center gap-2.5 rounded-md border border-border bg-card py-1.5 pr-1.5 pl-2"
        data-testid="character-relationship-chosen"
      >
        <CharacterRelationshipPicture :target="model" variant="thumbnail" />
        <span class="min-w-0 flex-1 text-sm leading-snug font-medium wrap-anywhere">
          {{ targetName(model) }}
          <span v-if="model.event" class="block text-xs font-normal text-muted-foreground">
            {{ model.event.writtenDate }}
          </span>
        </span>
        <UiButton
          type="button"
          size="sm"
          variant="ghost"
          class="shrink-0"
          data-testid="character-relationship-change"
          @click="change"
        >
          {{ $t("entity.character.relationship.form.change") }}
        </UiButton>
      </div>
      <p
        v-if="model.isPrivate"
        class="flex items-start gap-1.5 text-caption text-muted-foreground"
        data-testid="character-relationship-private"
      >
        <PhEyeClosed size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
        {{ $t(`entity.character.relationship.form.${PRIVATE_NOTES[model.type]}`) }}
      </p>
    </template>

    <template v-else>
      <UiLabel :for="`${id}-search`">
        {{ $t("entity.character.relationship.form.target") }}
      </UiLabel>
      <CharacterTargetPicker
        :id
        test-id="character-relationship"
        :label="$t('entity.character.relationship.form.target')"
        :targets
        :world-id
        :excluded
        :has-failed
        :start-kind="kind"
        @choose="(target) => (model = target)"
        @retry="emit('retry')"
      />
    </template>
  </div>
</template>
