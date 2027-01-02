<script lang="ts" setup>
import { PhX } from "@phosphor-icons/vue"
import { MAP_ITEMS_MAX, type MapItem } from "@@/models/RelationshipMaps"
import type { RelationshipTarget } from "@@/models/Relationships"
import { sortTargets } from "~/utils/character/relationshipForm"
import { itemKey, placeNew } from "~/utils/character/relationshipMap"

const { open, items } = defineProps<{
  open: boolean
  items: MapItem[]
  targets?: RelationshipTarget[]
  worldId: number
  hasFailed?: boolean
}>()

const emit = defineEmits<{ add: [items: MapItem[]]; retry: []; close: []; closed: [] }>()

const { locale } = useI18n()
const id = useId()

const chosen = ref(new Map<string, RelationshipTarget>())
watch(
  () => open,
  () => {
    chosen.value = new Map()
  }
)

const onMap = computed(() => new Set(items.map(({ target }) => itemKey(target))))
const chosenKeys = computed(() => new Set(chosen.value.keys()))
const isFull = computed(() => items.length + chosen.value.size >= MAP_ITEMS_MAX)

function toggle(target: RelationshipTarget) {
  const key = itemKey(target)
  if (!chosen.value.delete(key)) chosen.value.set(key, target)
}

function submit() {
  const added = sortTargets([...chosen.value.values()], locale.value)
  if (!added.length) return
  const places = placeNew(items, added.length)
  emit(
    "add",
    added.map((target, index) => ({ target, ...places[index]! }))
  )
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
      @escape-key-down="emit('close')"
      @close-auto-focus="handleClosed"
    >
      <UiAlertDialogTitle class="pr-10 text-2xl">{{ $t("entity.map.add") }}</UiAlertDialogTitle>
      <UiAlertDialogDescription>{{ $t("entity.map.addHelp") }}</UiAlertDialogDescription>

      <UiButton
        type="button"
        size="icon"
        variant="ghost"
        class="absolute top-4 right-4"
        :title="$t('ui.action.close')"
        :aria-label="$t('ui.action.close')"
        @click="emit('close')"
      >
        <PhX size="20" />
      </UiButton>

      <form class="grid grid-cols-1 gap-5" data-testid="map-add-form" @submit.prevent="submit">
        <div class="grid grid-cols-1 gap-2">
          <CharacterTargetPicker
            :id
            test-id="map-add"
            :label="$t('entity.character.relationship.form.search')"
            :targets
            :world-id
            :excluded="onMap"
            :chosen="chosenKeys"
            :is-full
            :has-failed
            @choose="toggle"
            @retry="emit('retry')"
          />
          <p
            v-if="isFull"
            role="status"
            class="text-sm text-muted-foreground"
            data-testid="map-add-full"
          >
            {{ $t("entity.map.full", { max: MAP_ITEMS_MAX }) }}
          </p>
        </div>

        <footer class="flex justify-end gap-2">
          <UiButton type="button" size="sm" variant="outline" @click="emit('close')">
            {{ $t("ui.action.cancel") }}
          </UiButton>
          <UiButton size="sm" :disabled="!chosen.size" data-testid="map-add-submit">
            {{ $t("entity.map.addChosen", { count: chosen.size }, chosen.size) }}
          </UiButton>
        </footer>
      </form>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
