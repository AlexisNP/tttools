<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import {
  PhCheck,
  PhCircleNotch,
  PhDotsThreeVertical,
  PhDownloadSimple,
  PhEye,
  PhEyeClosed,
  PhLink,
  PhPencilSimple,
  PhPlus,
  PhTrash,
  PhWarningCircle
} from "@phosphor-icons/vue"
import { MAP_ITEMS_MAX, type MapItem, type RelationshipMap } from "@@/models/RelationshipMaps"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import { ghostOpen, itemDestructive } from "@/lib/interactive"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import { sortTargets } from "~/utils/character/relationshipForm"
import {
  itemKey,
  relationshipsOf,
  replaceRelationships,
  toMapRelationship,
  toSourceAndTarget
} from "~/utils/character/relationshipMap"

definePageMeta({ middleware: ["auth-guard"], layout: "sidebar" })

const route = useRoute()
const id = Number(route.params.id)
const user = useSupabaseUser()
const { t, locale } = useI18n()
const { toast } = useToast()
const { origin } = useRequestURL()

const { data: loaded, error } = await useFetch<{ data: RelationshipMap | null }>(
  "/api/maps/query",
  { key: `my-map-${id}`, query: { id } }
)
throwLoadError(error.value, "Map not loaded")

const map = computed(() => {
  const data = loaded.value?.data
  return data && data.world?.gmId === user.value?.sub ? data : null
})
function change(changes: Partial<RelationshipMap>) {
  if (map.value) loaded.value = { data: { ...map.value, ...changes } }
}

const items = computed({
  get: () => map.value?.items ?? [],
  set: (value: MapItem[]) => change({ items: value })
})
const relationships = computed({
  get: () => map.value?.relationships ?? [],
  set: (value) => change({ relationships: value })
})
const onMap = computed(() =>
  sortTargets(
    items.value.map(({ target }) => target),
    locale.value
  )
)

const { state, retry, discard } = useMapSaving(id, items)
const { canUndo, handleArranged, undo } = useMapArranging(items)
useLeaveOnSignOut()

const canvas = useTemplateRef<{ arrange: () => void }>("canvas")

let hasNewItems = false
let firstItems: MapItem[] | undefined
watch(state, async (value) => {
  if (value !== "saved" || !hasNewItems) return
  hasNewItems = false
  const { data, error: failure } = await tryCatch(
    $fetch<{ data: RelationshipMap | null }>("/api/maps/query", { query: { id } })
  )
  const isUntouched = items.value === firstItems
  firstItems = undefined
  if (data?.data?.relationships) relationships.value = data.data.relationships
  if (isUntouched && relationships.value.length) {
    await nextTick()
    canvas.value?.arrange()
  }
  if (failure) {
    toast({
      title: t("entity.map.arrowsError"),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
  }
})

const status = computed(() => {
  if (map.value?.hidden) return t("entity.map.private")
  const { state: worldState, name: world } = map.value?.world ?? {}
  return worldState === "published"
    ? t("entity.map.public")
    : t("entity.map.publicLater", { world })
})
const isWorldHidden = computed(() => !!map.value?.world?.moderation?.hiddenAt)
const isShared = computed(
  () => !map.value?.hidden && map.value?.world?.state === "published" && !isWorldHidden.value
)
function setReviewRequested(reviewRequestedAt: string) {
  const world = map.value?.world
  if (world) change({ world: { ...world, moderation: { ...world.moderation, reviewRequestedAt } } })
}

const board = useTemplateRef<HTMLElement>("board")
const addButton = useTemplateRef<ComponentPublicInstance>("addButton")
const detailsButton = useTemplateRef<ComponentPublicInstance>("detailsButton")
const imageButton = useTemplateRef<ComponentPublicInstance>("imageButton")
const deleteButton = useTemplateRef<ComponentPublicInstance>("deleteButton")
const menuButton = useTemplateRef<ComponentPublicInstance>("menuButton")

async function focusShown(...buttons: (ComponentPublicInstance | null)[]) {
  await nextTick()
  buttons
    .map((button) => button?.$el as HTMLElement | undefined)
    .find((element) => element?.checkVisibility())
    ?.focus()
}
async function focusItem(key: string | undefined) {
  await nextTick()
  board.value
    ?.querySelector<HTMLElement>(`[data-id="${key}"] [data-testid="map-item"]`)
    ?.focus({ preventScroll: true })
}

const selected = ref<string>()
const selectedTarget = computed(() =>
  onMap.value.find((target) => itemKey(target) === selected.value)
)
const selectedRelationships = computed({
  get: () => relationshipsOf(selectedTarget.value?.id ?? 0, items.value, relationships.value),
  set: (value: Relationship[]) => {
    const { id: sourceId } = selectedTarget.value ?? {}
    if (sourceId === undefined) return
    relationships.value = replaceRelationships(
      relationships.value,
      selectedRelationships.value,
      value.map((relationship) => toMapRelationship(sourceId, relationship))
    )
  }
})
function closePanel() {
  const key = selected.value
  selected.value = undefined
  void focusItem(key)
}
function removeSelected() {
  items.value = items.value.filter(({ target }) => itemKey(target) !== selected.value)
  selected.value = undefined
  void focusShown(addButton.value)
}

const link = shallowRef<{
  source: RelationshipTarget
  target: RelationshipTarget | null
  from: string
}>()
const isLinking = ref(false)
function openLink({ start, end }: { start: RelationshipTarget; end?: RelationshipTarget }) {
  const from = itemKey(start)
  if (end) link.value = { ...toSourceAndTarget({ start, end }), from }
  else {
    selected.value = from
    link.value = { source: start, target: null, from }
  }
  isLinking.value = true
}
function handleLinked(saved: Relationship) {
  if (!link.value) return
  relationships.value = [...relationships.value, toMapRelationship(link.value.source.id, saved)]
  isLinking.value = false
}

const { targets, hasFailed, load } = useRelationshipTargets(() => map.value?.world?.id)
const isAdding = ref(false)
const hasOpenedAdding = useOpenedOnce(isAdding)
function openAdding() {
  isAdding.value = true
  void load()
}
function handleAdded(added: MapItem[]) {
  hasNewItems = true
  const isFirst = !items.value.length
  items.value = [...items.value, ...added]
  firstItems = isFirst ? items.value : undefined
  isAdding.value = false
}

const isEditing = ref(false)
const hasOpenedDetails = useOpenedOnce(isEditing)
function handleDetailsSaved({ name, hidden }: RelationshipMap) {
  change({ name, hidden })
  isEditing.value = false
}

const isDownloading = ref(false)
const hasOpenedImage = useOpenedOnce(isDownloading)
function handleImageClosed(event: Event) {
  event.preventDefault()
  void focusShown(imageButton.value, menuButton.value)
}

const isDeleting = ref(false)
const hasOpenedDelete = useOpenedOnce(isDeleting)
async function handleDeleted() {
  if (!map.value) return
  discard()
  isDeleting.value = false
  toast({
    title: t("entity.map.deleted", { name: map.value.name }),
    variant: "success",
    duration: ToastLifetime.SHORT
  })
  await navigateTo(`/my/worlds/${map.value.world?.id}`)
}

async function copyLink() {
  const url = `${origin}${mapPath(map.value?.shortId ?? "")}`
  const { error: failure } = await tryCatch((async () => navigator.clipboard.writeText(url))())
  toast({
    title: t(`entity.character.${failure ? "copyError" : "linkCopied"}`),
    variant: failure ? "destructive" : "default",
    duration: ToastLifetime.SHORT
  })
}
</script>

<template>
  <div v-if="map" class="flex h-full min-w-0 flex-col">
    <Head>
      <Title>{{ map.name }}</Title>
    </Head>

    <header class="grid gap-3 border-b px-4 py-4 md:px-14 md:py-6">
      <Breadcrumb
        :items="[
          { label: map.world?.name, to: `/my/worlds/${map.world?.id}` },
          { label: map.name }
        ]"
      />
      <ModerationNotice
        v-if="isWorldHidden && map.world?.moderation"
        target="world"
        :target-id="map.world.id!"
        :moderation="map.world.moderation"
        class="max-w-3xl"
        @requested="setReviewRequested"
      />

      <div class="flex items-start justify-between gap-x-6 gap-y-3 max-md:gap-x-3 lg:items-center">
        <div class="grid min-w-0 gap-1.5">
          <Heading level="h1" class="wrap-anywhere" data-testid="map-name">{{ map.name }}</Heading>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <p class="flex items-center gap-1.5" data-testid="map-status">
              <PhEyeClosed v-if="map.hidden" size="16" class="shrink-0" aria-hidden="true" />
              <PhEye v-else size="16" class="shrink-0" aria-hidden="true" />
              {{ status }}
            </p>
            <p data-testid="map-count">
              {{ $t("entity.map.items", { count: items.length }, items.length) }}
            </p>
            <div role="status" class="flex items-center gap-1.5" data-testid="map-saving">
              <template v-if="state === 'idle'">{{ $t("entity.map.autoSave") }}</template>
              <template v-else>
                <PhCircleNotch
                  v-if="state === 'saving'"
                  size="16"
                  class="shrink-0 animate-spin"
                  aria-hidden="true"
                />
                <PhCheck
                  v-else-if="state === 'saved'"
                  size="16"
                  class="shrink-0"
                  aria-hidden="true"
                />
                <PhWarningCircle
                  v-else
                  size="16"
                  class="shrink-0 text-destructive"
                  aria-hidden="true"
                />
                {{ $t(`entity.map.${state}`) }}
              </template>
            </div>
            <UiButton
              v-if="state === 'failed'"
              type="button"
              size="xs"
              variant="outline"
              data-testid="map-saving-retry"
              @click="retry"
            >
              {{ $t("ui.action.retry") }}
            </UiButton>
          </div>
        </div>

        <div class="flex shrink-0 gap-2">
          <UiButton
            ref="addButton"
            type="button"
            size="sm"
            class="gap-1.5 max-md:size-9 max-md:p-0"
            :disabled="items.length >= MAP_ITEMS_MAX"
            :title="$t('entity.map.add')"
            data-testid="map-add"
            @click="openAdding"
          >
            <PhPlus size="18" />
            <span class="max-md:sr-only">{{ $t("entity.map.add") }}</span>
          </UiButton>
          <UiButton
            ref="detailsButton"
            type="button"
            size="sm"
            variant="outline"
            class="gap-1.5 max-lg:hidden"
            data-testid="map-details"
            @click="isEditing = true"
          >
            <PhPencilSimple size="16" />
            {{ $t("entity.map.details") }}
          </UiButton>
          <UiButton
            v-if="isShared"
            type="button"
            size="sm"
            variant="outline"
            class="gap-1.5 max-lg:hidden"
            data-testid="map-copy-link"
            @click="copyLink"
          >
            <PhLink size="16" />
            {{ $t("entity.character.copyLink") }}
          </UiButton>
          <UiButton
            v-if="items.length"
            ref="imageButton"
            type="button"
            size="icon-sm"
            variant="outline"
            class="max-lg:hidden"
            :aria-label="$t('entity.map.image.download')"
            :title="$t('entity.map.image.download')"
            data-testid="map-download"
            @click="isDownloading = true"
          >
            <PhDownloadSimple size="16" />
          </UiButton>
          <UiButton
            ref="deleteButton"
            type="button"
            size="icon-sm"
            variant="destructive"
            class="max-lg:hidden"
            :aria-label="$t('entity.map.delete')"
            :title="$t('entity.map.delete')"
            data-testid="map-delete"
            @click="isDeleting = true"
          >
            <PhTrash size="16" />
          </UiButton>

          <UiDropdownMenu>
            <UiDropdownMenuTrigger as-child>
              <UiButton
                ref="menuButton"
                type="button"
                size="icon-sm"
                variant="ghost"
                class="lg:hidden"
                :class="ghostOpen"
                :aria-label="$t('entity.map.actions')"
                data-testid="map-menu"
              >
                <PhDotsThreeVertical size="22" weight="bold" />
              </UiButton>
            </UiDropdownMenuTrigger>
            <UiDropdownMenuContent align="end" :collision-padding="20">
              <UiDropdownMenuItem
                class="flex items-center gap-[1ch]"
                data-testid="map-menu-details"
                @select="isEditing = true"
              >
                <PhPencilSimple size="18" />
                {{ $t("entity.map.details") }}
              </UiDropdownMenuItem>
              <UiDropdownMenuItem
                v-if="isShared"
                class="flex items-center gap-[1ch]"
                data-testid="map-menu-copy-link"
                @select="copyLink"
              >
                <PhLink size="18" />
                {{ $t("entity.character.copyLink") }}
              </UiDropdownMenuItem>
              <UiDropdownMenuItem
                v-if="items.length"
                class="flex items-center gap-[1ch]"
                data-testid="map-menu-download"
                @select="isDownloading = true"
              >
                <PhDownloadSimple size="18" />
                {{ $t("entity.map.image.download") }}
              </UiDropdownMenuItem>
              <UiDropdownMenuSeparator />
              <UiDropdownMenuItem
                class="flex items-center gap-[1ch]"
                :class="itemDestructive"
                data-testid="map-menu-delete"
                @select="isDeleting = true"
              >
                <PhTrash size="18" />
                {{ $t("entity.map.delete") }}
              </UiDropdownMenuItem>
            </UiDropdownMenuContent>
          </UiDropdownMenu>
        </div>
      </div>
    </header>

    <div ref="board" class="flex min-h-120 flex-1 basis-0 max-lg:flex-col" data-testid="map-board">
      <div
        v-if="!items.length"
        class="grid flex-1 place-content-center justify-items-center gap-4 p-6 text-center"
        data-testid="map-empty"
      >
        <p class="max-w-prose text-muted-foreground">{{ $t("entity.map.empty") }}</p>
        <UiButton
          type="button"
          size="sm"
          class="gap-1.5"
          data-testid="map-empty-add"
          @click="openAdding"
        >
          <PhPlus size="18" />
          {{ $t("entity.map.add") }}
        </UiButton>
      </div>
      <div v-else class="relative min-h-0 min-w-0 flex-1">
        <div class="absolute inset-0">
          <LazyMapCanvas
            ref="canvas"
            :items
            :relationships
            :selected
            :can-undo
            @select="(key) => (selected = key)"
            @moved="(moved) => (items = moved)"
            @arranged="handleArranged"
            @undo="undo"
            @link="openLink"
          />
        </div>
      </div>

      <MapPanel
        v-if="selectedTarget && map.world"
        v-model="selectedRelationships"
        :target="selectedTarget"
        :targets="onMap"
        :world-id="map.world.id!"
        class="overflow-y-auto max-lg:max-h-1/2 max-lg:rounded-t-xl max-lg:border-t lg:w-80 lg:shrink-0 lg:border-l"
        @remove="removeSelected"
        @close="closePanel"
        @keydown.esc="closePanel"
      />
    </div>

    <LazyMapAddItems
      v-if="hasOpenedAdding && map.world"
      :open="isAdding"
      :items
      :targets
      :world-id="map.world.id!"
      :has-failed
      @add="handleAdded"
      @retry="load"
      @close="isAdding = false"
      @closed="focusShown(addButton)"
    />
    <LazyCharacterDialogRelationship
      v-if="link"
      :open="isLinking"
      :source="link.source"
      :target="link.target"
      :relationship="null"
      :targets="onMap"
      @saved="handleLinked"
      @close="isLinking = false"
      @closed="focusItem(link.from)"
    />
    <LazyMapDialogDetails
      v-if="hasOpenedDetails && map.world"
      :open="isEditing"
      :world-id="map.world.id!"
      :map
      @saved="handleDetailsSaved"
      @close="isEditing = false"
      @closed="focusShown(detailsButton, menuButton)"
    />
    <LazyMapDialogImage
      v-if="hasOpenedImage"
      :open="isDownloading"
      :name="map.name"
      :world="map.world?.name ?? ''"
      :items
      :relationships
      can-arrange
      @close="isDownloading = false"
      @closed="handleImageClosed"
    />
    <LazyCharacterDialogDelete
      v-if="hasOpenedDelete"
      :open="isDeleting"
      :title="$t('entity.map.delete')"
      :text="$t('entity.map.deleteText', { name: map.name })"
      :url="`/api/maps/${map.id}`"
      @deleted="handleDeleted"
      @close="isDeleting = false"
      @closed="focusShown(deleteButton, menuButton)"
    />
  </div>

  <div v-else class="px-4 py-4 md:px-14 md:py-8">
    <Head>
      <Title>{{ $t("entity.map.notFound") }}</Title>
    </Head>
    <NotFound
      :title="$t('entity.map.notFound')"
      :text="$t('entity.map.notFoundText')"
      to="/my"
      data-testid="map-not-found"
    />
  </div>
</template>
