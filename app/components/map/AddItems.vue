<script lang="ts" setup>
import { PhEyeClosed, PhMagnifyingGlass, PhX } from "@phosphor-icons/vue"
import { MAP_ITEMS_MAX, type MapItem } from "@@/models/RelationshipMaps"
import type { RelationshipTarget } from "@@/models/Relationships"
import { ghostHover } from "@/lib/interactive"
import { findTargets, targetName } from "~/utils/character/relationshipForm"
import { itemKey, placeNew } from "~/utils/character/relationshipMap"

const ROWS = 50

const { open, items, targets } = defineProps<{
  open: boolean
  items: MapItem[]
  targets?: RelationshipTarget[]
  hasFailed?: boolean
}>()

const emit = defineEmits<{ add: [items: MapItem[]]; retry: []; close: []; closed: [] }>()

const query = ref("")
const shownNb = ref(ROWS)
const chosen = ref(new Set<string>())
watch(
  () => open,
  () => {
    query.value = ""
    chosen.value = new Set()
  }
)
watch(query, () => {
  shownNb.value = ROWS
})

const others = computed(() => {
  const onMap = new Set(items.map(({ target }) => itemKey(target)))
  return targets?.filter((target) => !onMap.has(itemKey(target)))
})
const found = computed(() => findTargets(others.value ?? [], query.value))
const rows = computed(() => found.value.slice(0, shownNb.value))
const isFull = computed(() => items.length + chosen.value.size >= MAP_ITEMS_MAX)

function toggle(target: RelationshipTarget) {
  const key = itemKey(target)
  if (!chosen.value.delete(key)) chosen.value.add(key)
}

function submit() {
  const added = others.value?.filter((target) => chosen.value.has(itemKey(target))) ?? []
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
          <div class="relative">
            <PhMagnifyingGlass
              size="16"
              class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <UiInput
              v-model="query"
              type="search"
              autocomplete="off"
              class="pl-9"
              :placeholder="$t('entity.character.relationship.form.search')"
              :aria-label="$t('entity.character.relationship.form.search')"
              data-testid="map-add-search"
              @keydown.enter.prevent
            />
          </div>

          <div v-if="hasFailed" class="grid justify-items-start gap-2" role="alert">
            <FieldError>{{ $t("entity.character.relationship.form.loadError") }}</FieldError>
            <UiButton
              type="button"
              variant="outline"
              size="xs"
              data-testid="map-add-retry"
              @click="emit('retry')"
            >
              {{ $t("ui.action.retry") }}
            </UiButton>
          </div>

          <div
            v-else
            class="h-72 overflow-y-auto rounded-md border border-popover-border bg-popover p-1 text-sm"
          >
            <template v-if="!others">
              <div
                v-for="row in 4"
                :key="row"
                class="flex min-h-11 items-center gap-2.5 px-2 py-1"
                aria-hidden="true"
              >
                <UiSkeleton class="size-8 shrink-0 rounded-sm" />
                <UiSkeleton class="h-2.5 w-2/5 rounded-sm" />
              </div>
            </template>
            <ul v-else-if="rows.length">
              <li v-for="target in rows" :key="itemKey(target)">
                <label
                  class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1 transition-colors has-disabled:pointer-events-none has-disabled:text-muted-foreground"
                  :class="ghostHover"
                  data-testid="map-add-option"
                >
                  <UiCheckbox
                    :model-value="chosen.has(itemKey(target))"
                    :disabled="isFull && !chosen.has(itemKey(target))"
                    @update:model-value="toggle(target)"
                  />
                  <CharacterRelationshipPicture :target variant="thumbnail" />
                  <span class="min-w-0 flex-1 leading-snug wrap-anywhere">
                    {{ targetName(target) }}
                    <span
                      v-if="target.type === 'category'"
                      class="block text-xs text-muted-foreground"
                    >
                      {{ $t("entity.category.nameSingular") }}
                    </span>
                  </span>
                  <span
                    v-if="target.isPrivate"
                    class="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
                  >
                    <PhEyeClosed size="14" aria-hidden="true" />
                    {{
                      $t(
                        `entity.character.${target.type === "character" ? "private" : "category.form.isHidden"}`
                      )
                    }}
                  </span>
                </label>
              </li>
            </ul>
            <p v-else class="p-2" role="status" data-testid="map-add-none">
              {{
                others.length
                  ? $t("entity.character.relationship.form.none")
                  : $t("entity.map.nothingLeft")
              }}
            </p>
            <UiButton
              v-if="found.length > rows.length"
              type="button"
              size="sm"
              variant="ghost"
              class="mt-1 w-full"
              data-testid="map-add-more"
              @click="shownNb += ROWS"
            >
              {{ $t("entity.character.ages.showMore") }}
            </UiButton>
          </div>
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
