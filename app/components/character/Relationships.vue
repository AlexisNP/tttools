<script lang="ts" setup>
import { PhPlus } from "@phosphor-icons/vue"
import type { Character } from "@@/models/Characters"
import { RELATIONSHIPS_MAX, type Relationship } from "@@/models/Relationships"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import { targetName } from "~/utils/character/relationshipForm"

const { character, readOnly = false } = defineProps<{
  character: Character
  readOnly?: boolean
}>()

const relationships = defineModel<Relationship[]>({ required: true })

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()
const { targets, hasFailed, load } = useRelationshipTargets(() => character.worldId)

const isFull = computed(() => relationships.value.length >= RELATIONSHIPS_MAX)

const edited = ref<Relationship | null>(null)
const isEditing = ref(false)
const hasOpenedForm = useOpenedOnce(isEditing)

function openForm(relationship: Relationship | null) {
  edited.value = relationship
  isEditing.value = true
  void load()
}

function replace(saved: Relationship) {
  relationships.value = relationships.value.map((other) => (other.id === saved.id ? saved : other))
}

function handleSaved(saved: Relationship) {
  if (edited.value) replace(saved)
  else relationships.value = [...relationships.value, saved]
  isEditing.value = false
}

const isBusy = ref(false)
async function toggle({ id, hidden }: Relationship) {
  if (isBusy.value) return
  isBusy.value = true
  const { data, error } = await tryCatch(
    $fetch<Relationship>(`/api/characters/relationships/${id}`, {
      method: "PATCH",
      body: { hidden: !hidden }
    })
  )
  isBusy.value = false
  if (!error) return replace(data)
  if (tellIfBanned(error)) return
  toast({
    title: t("entity.character.relationship.saveError"),
    variant: "destructive",
    duration: ToastLifetime.MEDIUM
  })
}

const deleted = ref<Relationship | null>(null)
const isDeleting = ref(false)
function askDeletion(relationship: Relationship) {
  deleted.value = relationship
  isDeleting.value = true
}
function handleDeleted() {
  relationships.value = relationships.value.filter(({ id }) => id !== deleted.value?.id)
  isDeleting.value = false
}

async function focusAfter(relationship: Relationship | null) {
  await nextTick()
  const last = relationships.value.at(-1)
  const ids = [
    `relationship-menu-${relationship?.id}`,
    "relationship-add",
    `relationship-menu-${last?.id}`
  ]
  ids
    .map((id) => document.getElementById(id))
    .find((element) => element)
    ?.focus()
}
</script>

<template>
  <section
    v-if="relationships.length || !readOnly"
    aria-labelledby="relationships-title"
    class="grid grid-cols-1 content-start gap-3.5 border-t pt-5"
    data-testid="character-relationships"
  >
    <Heading id="relationships-title" level="h2">
      {{ $t("entity.character.relationship.title") }}
    </Heading>

    <ul v-if="relationships.length" class="grid grid-cols-1 gap-3.5">
      <li v-for="relationship in relationships" :key="relationship.id">
        <CharacterRelationshipRow
          :relationship
          :read-only
          @edit="openForm(relationship)"
          @toggle="toggle(relationship)"
          @delete="askDeletion(relationship)"
        />
      </li>
    </ul>

    <template v-if="!readOnly">
      <p
        v-if="!relationships.length"
        class="text-sm wrap-anywhere text-muted-foreground"
        data-testid="character-relationships-empty"
      >
        {{ $t("entity.character.relationship.empty", { name: character.name }) }}
      </p>
      <p
        v-if="isFull"
        class="text-sm text-muted-foreground"
        data-testid="character-relationships-full"
      >
        {{ $t("entity.character.relationship.full", { max: RELATIONSHIPS_MAX }) }}
      </p>
      <UiButton
        v-else
        id="relationship-add"
        type="button"
        size="sm"
        variant="outline"
        class="gap-1.5 justify-self-start"
        data-testid="character-relationship-add"
        @click="openForm(null)"
      >
        <PhPlus size="16" weight="bold" />
        {{ $t("entity.character.relationship.add") }}
      </UiButton>
    </template>

    <LazyCharacterDialogRelationship
      v-if="hasOpenedForm"
      :open="isEditing"
      :source="character"
      :relationship="edited"
      :targets
      :has-failed
      @saved="handleSaved"
      @retry="load"
      @close="isEditing = false"
      @closed="focusAfter(edited)"
    />
    <LazyCharacterDialogDelete
      v-if="deleted"
      :open="isDeleting"
      :title="$t('entity.character.relationship.delete')"
      :text="
        $t('entity.character.relationship.deleteText', {
          name: deleted.name,
          target: targetName(deleted.target)
        })
      "
      :url="`/api/characters/relationships/${deleted.id}`"
      @deleted="handleDeleted"
      @close="isDeleting = false"
      @closed="focusAfter(deleted)"
    />
  </section>
</template>
