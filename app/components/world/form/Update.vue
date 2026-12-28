<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhCircleNotch, PhPaintBrush, PhWrench } from "@phosphor-icons/vue"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import type { Calendar } from "@@/models/CalendarConfig"
import { WORLD_DESCRIPTION_MAX, WORLD_NAME_MAX, type World } from "@@/models/World"
import { bannerChange, toFormBanner, type FormBanner } from "~/utils/worldBannerForm"

const { toast } = useToast()
const { t } = useI18n()
const { tellIfBanned } = useAccountBan()

const user = useSupabaseUser()

const props = defineProps<{
  world: World | null
}>()

const worldSkeleton = ref<World>({ ...props.world } as World)

/** The banner until saved: sent after the world, and only when it changed */
const banner = ref<FormBanner>(toFormBanner(props.world?.bannerPath))

onMounted(() => {
  worldSkeleton.value = { ...props.world } as World
  banner.value = toFormBanner(props.world?.bannerPath)
})

const { data: calendars } = useLazyFetch<{ data: Calendar[] }>("/api/calendars/query", {
  key: `world-calendars-${props.world?.id}`,
  query: { worldId: props.world?.id },
  immediate: Boolean(props.world?.id)
})
const sortedCalendars = computed(() => mainFirst(calendars.value?.data ?? []))
const storedMain = computed(() => sortedCalendars.value.find(({ isMain }) => isMain)?.id)
const chosenMain = ref<number>()
const mainCalendar = computed({
  get: () => chosenMain.value ?? storedMain.value,
  set: (id) => (chosenMain.value = id)
})

type FormTabs = "general" | "appearance"
const activeTab = ref<FormTabs>("general")

const newWorldName = shallowRef<ComponentPublicInstance>()
useFocus(newWorldName, { initialValue: true })

const isLoading = ref<boolean>(false)
const hasSaveError = ref<boolean>(false)

/**
 * === Form Validation ===
 */
const isDescriptionTooLong = computed(
  () => (worldSkeleton.value.description?.length ?? 0) > WORLD_DESCRIPTION_MAX
)

/** Whether the skeleton has a valid name, and a description that fits */
const validSkeleton = computed(() => worldSkeleton.value.name && !isDescriptionTooLong.value)

/** Sends the banner change, if any, once the world is saved */
async function saveBanner(worldId: number) {
  const url = `/api/worlds/${worldId}/banner`
  switch (bannerChange(props.world?.bannerPath, banner.value)) {
    case "upload": {
      if (banner.value.kind !== "new") return
      const form = new FormData()
      form.append("banner", banner.value.blob, "banner")
      await $fetch(url, { method: "POST", body: form })
      return
    }
    case "remove":
      await $fetch(url, { method: "DELETE" })
      return
  }
}

async function saveMainCalendar(worldId: number) {
  if (!chosenMain.value || chosenMain.value === storedMain.value) return
  await $fetch(`/api/worlds/${worldId}/main-calendar`, {
    method: "PATCH",
    body: { calendarId: chosenMain.value }
  })
}

async function handleSubmit() {
  if (!user.value || !worldSkeleton.value?.id) return

  isLoading.value = true
  hasSaveError.value = false

  // The banner is not in the body: only the banner routes set it, once its file is stored
  const { error } = await tryCatch(
    (async () => {
      await $fetch(`/api/worlds/${worldSkeleton.value.id}`, {
        method: "PATCH",
        body: { ...worldSkeleton.value, bannerPath: undefined }
      })
      await saveBanner(worldSkeleton.value.id!)
      await saveMainCalendar(worldSkeleton.value.id!)
    })()
  )

  if (error) {
    console.log(error.message)
    hasSaveError.value = !tellIfBanned(error)
    isLoading.value = false
    return
  }

  toast({
    title: t("entity.world.updatedToast.title", { world: worldSkeleton.value.name }),
    variant: "success",
    duration: ToastLifetime.SHORT
  })

  emit("on-saved")
}

/**
 * === Watch for name changes to display above ===
 */
const emit = defineEmits<{
  "on-changed-name": [calendarName: string]
  "on-saved": []
  "on-close": []
}>()

/** Hook to emit a debounced event for the changed skeleton name */
const handleNameChange = useDebounceFn(() => {
  emit("on-changed-name", worldSkeleton.value.name)
}, 400)

function handleFormCancel() {
  emit("on-close")
}
</script>

<template>
  <template v-if="worldSkeleton">
    <form class="h-full grid grid-rows-[1fr_auto]" @submit.prevent="handleSubmit">
      <UiTabs v-model:model-value="activeTab">
        <UiTabsList class="grid w-full h-auto grid-cols-2 gap-1 mb-4">
          <UiTabsTrigger value="general" class="font-bold" data-testid="world-tab-general">
            <div class="flex items-center gap-1">
              <PhWrench size="18" weight="fill" />

              {{ $t("entity.world.editDialog.tabs.general.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="appearance" class="font-bold" data-testid="world-tab-appearance">
            <div class="flex items-center gap-1">
              <PhPaintBrush size="18" weight="fill" />

              {{ $t("entity.world.editDialog.tabs.appearance.title") }}
            </div>
          </UiTabsTrigger>
        </UiTabsList>

        <UiTabsContent value="general" class="grid gap-4">
          <InputTitleField
            id="new-world-name"
            ref="newWorldName"
            v-model="worldSkeleton.name"
            name="new-world-name"
            required
            :maxlength="WORLD_NAME_MAX"
            :placeholder="$t('common.title')"
            @input="handleNameChange"
          />

          <div class="grid gap-2">
            <InputEditor
              v-model="worldSkeleton.description"
              disable-blocks
              :invalid="isDescriptionTooLong"
              :describedby="isDescriptionTooLong ? 'new-world-description-error' : undefined"
            />
            <FieldError
              v-if="isDescriptionTooLong"
              id="new-world-description-error"
              data-testid="description-too-long"
            >
              {{ $t("entity.world.descriptionTooLong", { max: WORLD_DESCRIPTION_MAX }) }}
            </FieldError>
          </div>

          <div class="grid gap-3">
            <UiLabel for="new-world-state">
              {{ $t("ui.contentState.label") }}
            </UiLabel>

            <InputContentState id="new-world-state" kind="world" v-model="worldSkeleton.state" />
          </div>

          <div v-if="sortedCalendars.length > 1" class="grid gap-3">
            <UiLabel for="world-main-calendar">
              {{ $t("entity.calendar.main.badge") }}
            </UiLabel>

            <div class="grid gap-1.5">
              <UiSelect v-model="mainCalendar">
                <UiSelectTrigger
                  id="world-main-calendar"
                  class="h-auto min-h-10 text-left wrap-anywhere"
                  aria-describedby="world-main-calendar-help"
                  data-testid="world-main-calendar"
                >
                  <UiSelectValue />
                </UiSelectTrigger>
                <UiSelectContent
                  position="popper"
                  class="max-w-(--reka-select-trigger-width) wrap-anywhere"
                >
                  <UiSelectItem
                    v-for="calendar in sortedCalendars"
                    :key="calendar.id"
                    :value="calendar.id!"
                  >
                    {{ calendar.name }}
                  </UiSelectItem>
                </UiSelectContent>
              </UiSelect>
              <p id="world-main-calendar-help" class="text-xs text-muted-foreground">
                {{ $t("entity.calendar.main.hint") }}
              </p>
            </div>
          </div>
        </UiTabsContent>

        <UiTabsContent value="appearance" class="grid gap-6">
          <div class="grid gap-3">
            <UiLabel for="new-world-color">
              {{ $t("ui.colors.label") }}
            </UiLabel>

            <InputColor id="new-world-color" v-model="worldSkeleton.color" />
          </div>

          <fieldset class="min-w-0">
            <legend id="new-world-scene-label" class="mb-3 text-sm font-medium">
              {{ $t("entity.world.scene.label") }}
            </legend>

            <WorldInputScene
              v-model="worldSkeleton.scene"
              aria-labelledby="new-world-scene-label"
              aria-describedby="new-world-scene-help"
            />

            <p id="new-world-scene-help" class="mt-3 text-sm text-muted-foreground">
              {{ $t("entity.world.scene.help") }}
            </p>
          </fieldset>

          <div class="grid gap-3">
            <UiLabel for="new-world-banner">
              {{ $t("entity.world.banner.label") }}
            </UiLabel>

            <WorldInputBanner id="new-world-banner" v-model="banner" />
          </div>
        </UiTabsContent>
      </UiTabs>

      <div>
        <FieldError v-if="hasSaveError" class="mt-4" data-testid="save-error">
          {{ $t("entity.world.editDialog.saveError") }}
        </FieldError>

        <footer class="flex justify-end gap-2 mt-6">
          <UiButton type="button" variant="destructive" @click="handleFormCancel">
            {{ $t("ui.action.cancel") }}
          </UiButton>

          <UiButton type="submit" :disabled="!validSkeleton || isLoading">
            <Transition name="fade">
              <PhCircleNotch v-if="isLoading" size="20" class="opacity-50 animate-spin" />
            </Transition>

            {{ $t("ui.action.save") }}
          </UiButton>
        </footer>
      </div>
    </form>
  </template>
</template>
