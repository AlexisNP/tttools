<script lang="ts" setup>
import { PhCircleNotch, PhFileJs, PhFileZip } from "@phosphor-icons/vue"
import type { Character } from "@@/models/Characters"
import type { World } from "@@/models/World"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const { open, characters, world, isWhole } = defineProps<{
  open: boolean
  characters: Character[]
  world: World
  isWhole?: boolean
}>()

const emit = defineEmits<{ close: []; closed: [event: Event] }>()

const { t } = useI18n()
const { toast } = useToast()
const { exporting, exportCharacters } = useCharacterExport()

const withoutPrivate = ref(false)
watch(
  () => open,
  (isOpen) => {
    if (isOpen) withoutPrivate.value = false
  }
)

const isEmpty = computed(() => withoutPrivate.value && !characters.some(isSeenByVisitors))

const leftOut = computed(() => {
  const hasEvents = characters.some(
    ({ hasEventRelationships, relationships }) =>
      hasEventRelationships || relationships?.some(({ target }) => target.type === "event")
  )
  if (isWhole) return hasEvents ? "events" : null
  return hasEvents ? "partialAndEvents" : "partial"
})

const formats = computed(() => [
  { format: "zip" as const, icon: PhFileZip, label: t("entity.character.export.zip") },
  { format: "json" as const, icon: PhFileJs, label: t("entity.character.export.json") }
])

async function exportAs(format: ExportFormat) {
  if (exporting.value || isEmpty.value) return
  const { data, error } = await tryCatch(
    exportCharacters(
      world,
      characters.map(({ id }) => id),
      { format, withPrivate: !withoutPrivate.value }
    )
  )
  if (error) {
    toast({
      title: t("entity.character.export.error"),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
    return
  }

  const { skipped, isTooLarge } = data
  const warnings = [
    ...(isTooLarge ? [t("entity.character.export.tooLarge")] : []),
    ...(skipped.length
      ? [t("entity.character.export.skipped", { count: skipped.length }, skipped.length)]
      : [])
  ]
  if (warnings.length) {
    toast({
      title: t("entity.character.export.done"),
      description: warnings.join(" "),
      variant: "warning",
      duration: ToastLifetime.LONG
    })
  }
  emit("close")
}
</script>

<template>
  <UiDialog :open @update:open="(isOpen) => !isOpen && emit('close')">
    <UiDialogContent
      class="max-w-140 max-md:inset-0 max-md:max-h-full max-md:w-full max-md:max-w-full max-md:translate-0 max-md:content-start max-md:rounded-none"
      @close-auto-focus="emit('closed', $event)"
    >
      <UiDialogHeader class="pr-6 text-left">
        <UiDialogTitle>
          {{ t("entity.character.export.title", { count: characters.length }, characters.length) }}
        </UiDialogTitle>
        <UiDialogDescription>{{ t("entity.character.export.text") }}</UiDialogDescription>
      </UiDialogHeader>

      <div class="grid gap-5" data-testid="characters-export">
        <div class="flex items-start gap-3">
          <UiSwitch
            id="characters-export-without-private"
            v-model="withoutPrivate"
            class="mt-0.5"
            data-testid="characters-export-without-private"
          />
          <UiLabel for="characters-export-without-private" class="grid gap-1">
            {{ t("entity.character.export.withoutPrivate") }}
            <span class="text-caption font-normal text-muted-foreground">
              {{ t("entity.character.export.withoutPrivateHint") }}
            </span>
          </UiLabel>
        </div>

        <p v-if="isEmpty" class="text-sm" role="status" data-testid="characters-export-nothing">
          {{ t("entity.character.export.nothing", characters.length) }}
        </p>
        <p
          v-else-if="leftOut"
          class="text-caption text-muted-foreground"
          data-testid="characters-export-left-out"
        >
          {{ t(`entity.character.export.${leftOut}`) }}
        </p>

        <div class="flex gap-2 max-md:grid">
          <UiButton
            v-for="{ format, icon, label } in formats"
            :key="format"
            type="button"
            :variant="format === 'zip' ? 'default' : 'outline'"
            class="gap-2"
            :disabled="!!exporting || isEmpty"
            :data-testid="`characters-export-${format}`"
            @click="exportAs(format)"
          >
            <PhCircleNotch
              v-if="exporting === format"
              size="18"
              class="animate-spin"
              aria-hidden="true"
            />
            <component :is="icon" v-else size="18" weight="fill" aria-hidden="true" />
            {{ label }}
          </UiButton>
        </div>
      </div>
    </UiDialogContent>
  </UiDialog>
</template>
