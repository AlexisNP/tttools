<script lang="ts" setup>
import { PhPlus } from "@phosphor-icons/vue"
import type { Character } from "@@/models/Characters"
import {
  RELATIONSHIPS_MAX,
  type Relationship,
  type RelationshipTarget
} from "@@/models/Relationships"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import {
  TARGET_KINDS,
  targetKind,
  targetName,
  type TargetKind
} from "~/utils/character/relationshipForm"

const {
  character,
  targets,
  readOnly = false
} = defineProps<{
  character: Pick<Character, "id" | "name" | "worldId">
  targets?: RelationshipTarget[]
  readOnly?: boolean
}>()

const relationships = defineModel<Relationship[]>({ required: true })

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()
const { targets: loaded, hasFailed, load } = useRelationshipTargets(() => character.worldId)

const isFull = computed(() => relationships.value.length >= RELATIONSHIPS_MAX)

const [DefineList, List] = createReusableTemplate<{ rows: Relationship[] }>()

const activeKind = ref<TargetKind>("characters")
const lists = computed(() =>
  TARGET_KINDS.map((kind) => ({
    kind,
    rows: relationships.value.filter((relationship) => targetKind(relationship.target) === kind)
  })).filter(({ rows }) => rows.length)
)
const shownList = computed(
  () => lists.value.find(({ kind }) => kind === activeKind.value) ?? lists.value[0]
)

const edited = ref<Relationship | null>(null)
const isEditing = ref(false)
const hasOpenedForm = useOpenedOnce(isEditing)

function openForm(relationship: Relationship | null) {
  edited.value = relationship
  isEditing.value = true
  if (!targets) void load()
}

function replace(saved: Relationship) {
  relationships.value = relationships.value.map((other) => (other.id === saved.id ? saved : other))
}

function handleSaved(saved: Relationship) {
  if (edited.value) replace(saved)
  else relationships.value = [...relationships.value, saved]
  activeKind.value = targetKind(saved.target)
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
  const last = shownList.value?.rows.at(-1)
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
  <div class="grid grid-cols-1 content-start gap-3.5">
    <DefineList v-slot="{ rows }">
      <ul class="grid grid-cols-1 gap-3.5">
        <li v-for="relationship in rows" :key="relationship.id">
          <CharacterRelationshipRow
            :relationship
            :read-only
            @edit="openForm(relationship)"
            @toggle="toggle(relationship)"
            @delete="askDeletion(relationship)"
          />
        </li>
      </ul>
    </DefineList>

    <UiTabs v-if="lists.length > 1" v-model="activeKind">
      <UiTabsList class="grid h-auto w-full max-w-sm grid-cols-2">
        <UiTabsTrigger
          v-for="{ kind, rows } in lists"
          :key="kind"
          :value="kind"
          class="h-full px-1.5 leading-tight whitespace-normal"
          :data-testid="`character-relationships-tab-${kind}`"
        >
          {{ $t(`entity.character.relationship.tabs.${kind}`, { count: rows.length }) }}
        </UiTabsTrigger>
      </UiTabsList>
      <UiTabsContent v-for="{ kind, rows } in lists" :key="kind" :value="kind" class="mt-3.5">
        <List :rows />
      </UiTabsContent>
    </UiTabs>
    <List v-else-if="shownList" :rows="shownList.rows" />

    <template v-if="!readOnly">
      <p
        v-if="!relationships.length"
        class="text-sm wrap-anywhere text-muted-foreground"
        data-testid="character-relationships-empty"
      >
        <slot name="empty">
          {{ $t("entity.character.relationship.empty", { name: character.name }) }}
        </slot>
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
      :targets="targets ?? loaded"
      :world-id="targets ? undefined : character.worldId"
      :start-kind="shownList?.kind"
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
        $t(
          `entity.character.relationship.${deleted.target.event ? 'deleteEventText' : 'deleteText'}`,
          {
            name: deleted.name,
            target: targetName(deleted.target)
          }
        )
      "
      :url="`/api/characters/relationships/${deleted.id}`"
      @deleted="handleDeleted"
      @close="isDeleting = false"
      @closed="focusAfter(deleted)"
    />
  </div>
</template>
