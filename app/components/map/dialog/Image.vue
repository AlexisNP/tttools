<script lang="ts" setup>
import { PhCircleNotch, PhDownloadSimple } from "@phosphor-icons/vue"
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import { download } from "~/utils/browser/download"
import { exportFileName } from "~/utils/browser/exportFile"
import { makeMapImage, type MapTheme, type MapPictures } from "~/utils/character/mapImage"
import { mapForVisitors, type MapSecrets } from "~/utils/character/relationshipMap"

const SMALL_TEXT_SCALE = 0.5
const SCOPES = ["visitors", "everything"] as const
const THEMES = ["light", "dark"] as const

const { open, name, world, items, relationships, canArrange } = defineProps<{
  open: boolean
  name: string
  world: string
  items: MapItem[]
  relationships: MapRelationship[]
  canArrange?: boolean
}>()

const emit = defineEmits<{ close: []; closed: [event: Event] }>()

const id = useId()
const { t, locale } = useI18n()
const colorMode = useColorMode()
const portraitUrl = useCharacterPortraitUrl()

const scope = ref<(typeof SCOPES)[number]>("visitors")
const theme = ref<MapTheme>("light")

const forVisitors = computed(() => mapForVisitors(items, relationships))
const shown = computed(() =>
  scope.value === "visitors" ? forVisitors.value : { items, relationships }
)

const secrets = computed(() =>
  (Object.entries(forVisitors.value.secrets) as [keyof MapSecrets, number][]).filter(
    ([, count]) => count > 0
  )
)
const secretsText = computed(() => {
  const list = new Intl.ListFormat(locale.value, { type: "conjunction" }).format(
    secrets.value.map(([kind, count]) => t(`entity.map.image.${kind}`, { count }, count))
  )
  const total = secrets.value.reduce((sum, [, count]) => sum + count, 0)
  return scope.value === "visitors"
    ? t("entity.map.image.leftOut", { list }, total)
    : t("entity.map.image.alsoShown", { list })
})

const image = shallowRef<{ blob: Blob; scale: number; url: string }>()
const isDrawing = ref(false)
const hasFailed = ref(false)
let pictures: MapPictures = new Map()
let turn = 0

function forget() {
  if (image.value) URL.revokeObjectURL(image.value.url)
  image.value = undefined
}

async function draw() {
  const current = ++turn
  hasFailed.value = false
  isDrawing.value = shown.value.items.length > 0
  if (!isDrawing.value) return forget()
  const { data, error } = await tryCatch(
    makeMapImage({ ...shown.value, name, world, theme: theme.value, pictures, portraitUrl })
  )
  if (current !== turn) return
  forget()
  isDrawing.value = false
  hasFailed.value = !!error
  if (data) image.value = { ...data, url: URL.createObjectURL(data.blob) }
}

function stop() {
  turn++
  isDrawing.value = false
  forget()
}

watch(
  () => open,
  (isOpen) => {
    if (!isOpen) return
    scope.value = "visitors"
    theme.value = colorMode.value === "dark" ? "dark" : "light"
    pictures = new Map()
  },
  { immediate: true }
)
watch([() => open, scope, theme], ([isOpen]) => (isOpen ? draw() : stop()), { immediate: true })
onBeforeUnmount(stop)

function save() {
  if (!image.value || isDrawing.value) return
  download(image.value.blob, exportFileName(name, new Date(), "png", "map"))
  emit("close")
}
</script>

<template>
  <UiDialog :open @update:open="(isOpen) => !isOpen && emit('close')">
    <UiDialogContent
      class="max-w-160 grid-cols-1 gap-5 max-md:inset-0 max-md:max-h-full max-md:w-full max-md:max-w-full max-md:translate-0 max-md:content-start max-md:rounded-none"
      @close-auto-focus="emit('closed', $event)"
    >
      <UiDialogHeader class="pr-6 text-left">
        <UiDialogTitle>{{ $t("entity.map.image.title") }}</UiDialogTitle>
        <UiDialogDescription>{{ $t("entity.map.image.text") }}</UiDialogDescription>
      </UiDialogHeader>

      <div
        class="relative grid h-[min(40svh,20rem)] place-items-center overflow-hidden rounded-md border bg-muted"
        data-testid="map-image-preview"
      >
        <img
          v-if="image"
          :src="image.url"
          :alt="$t('entity.map.image.preview')"
          class="absolute inset-0 size-full object-contain"
          :class="{ 'opacity-50': isDrawing }"
          data-testid="map-image"
        />
        <FieldError v-else-if="hasFailed" role="alert" class="p-4" data-testid="map-image-error">
          {{ $t("entity.map.image.error") }}
        </FieldError>
        <p
          v-else-if="!shown.items.length"
          class="p-4 text-center text-sm text-muted-foreground"
          data-testid="map-image-nothing"
        >
          {{ $t("entity.map.image.nothing") }}
        </p>
        <p
          v-if="isDrawing"
          role="status"
          class="relative flex items-center gap-2 rounded-md border bg-popover px-3 py-1.5 text-sm"
          data-testid="map-image-drawing"
        >
          <PhCircleNotch size="18" class="animate-spin" aria-hidden="true" />
          {{ $t("entity.map.image.drawing") }}
        </p>
      </div>

      <div v-if="secrets.length" class="grid grid-cols-1 gap-2" data-testid="map-image-scope">
        <p :id="`${id}-scope`" class="text-sm font-medium">{{ $t("entity.map.image.content") }}</p>
        <UiToggleGroup
          :model-value="scope"
          type="single"
          variant="outline"
          size="sm"
          class="w-fit"
          :aria-labelledby="`${id}-scope`"
          @update:model-value="(value) => value && (scope = value as typeof scope)"
        >
          <UiToggleGroupItem
            v-for="value in SCOPES"
            :key="value"
            :value
            :data-testid="`map-image-${value}`"
          >
            {{ $t(`entity.map.image.${value}`) }}
          </UiToggleGroupItem>
        </UiToggleGroup>
        <WarningNote v-if="scope === 'everything'" data-testid="map-image-secrets">
          <p>{{ secretsText }}</p>
        </WarningNote>
        <p v-else class="text-caption text-muted-foreground" data-testid="map-image-secrets">
          {{ secretsText }}
        </p>
      </div>

      <div class="grid grid-cols-1 gap-2">
        <p :id="`${id}-theme`" class="text-sm font-medium">
          {{ $t("entity.map.image.background") }}
        </p>
        <UiToggleGroup
          :model-value="theme"
          type="single"
          variant="outline"
          size="sm"
          class="w-fit"
          :aria-labelledby="`${id}-theme`"
          @update:model-value="(value) => value && (theme = value as MapTheme)"
        >
          <UiToggleGroupItem
            v-for="value in THEMES"
            :key="value"
            :value
            :data-testid="`map-image-${value}`"
          >
            {{ $t(`ui.${value}`) }}
          </UiToggleGroupItem>
        </UiToggleGroup>
      </div>

      <p
        v-if="image && image.scale < SMALL_TEXT_SCALE"
        class="text-caption text-muted-foreground"
        data-testid="map-image-small"
      >
        {{ $t("entity.map.image.smallText") }}
        <template v-if="canArrange">{{ $t("entity.map.image.arrangeFirst") }}</template>
      </p>

      <footer class="flex justify-end gap-2">
        <UiButton
          type="button"
          size="sm"
          variant="outline"
          data-testid="map-image-cancel"
          @click="emit('close')"
        >
          {{ $t("ui.action.cancel") }}
        </UiButton>
        <UiButton
          type="button"
          size="sm"
          class="gap-1.5"
          :disabled="!image || isDrawing"
          data-testid="map-image-submit"
          @click="save"
        >
          <PhDownloadSimple size="18" aria-hidden="true" />
          {{ $t("entity.map.image.submit") }}
        </UiButton>
      </footer>
    </UiDialogContent>
  </UiDialog>
</template>
