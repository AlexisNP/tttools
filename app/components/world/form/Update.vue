<script lang="ts" setup>
import { PhCircleNotch, PhPaintBrush, PhWrench } from "@phosphor-icons/vue"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import type { World } from "@@/models/World"
import { bannerChange, toFormBanner, type FormBanner } from "~/utils/worldBannerForm"

const { toast } = useToast()
const { t } = useI18n()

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

type FormTabs = "general" | "appearance"
const activeTab = ref<FormTabs>("general")

const newWorldName = shallowRef<HTMLInputElement>()
useFocus(newWorldName, { initialValue: true })

const isLoading = ref<boolean>(false)
const hasSaveError = ref<boolean>(false)

/**
 * === Form Validation ===
 */
/** Whether the skeleton has a valid name */
const validSkeleton = computed(() => worldSkeleton.value.name)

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
    })()
  )

  if (error) {
    console.log(error.message)
    hasSaveError.value = true
    isLoading.value = false
    return
  }

  toast({
    title: t("entity.world.updatedToast.title", { world: worldSkeleton.value.name }),
    variant: "success",
    duration: ToastLifetime.SHORT
  })

  emit("on-close")
  isLoading.value = false
}

/**
 * === Watch for name changes to display above ===
 */
const emit = defineEmits<{
  "on-changed-name": [calendarName: string]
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
          <input
            id="new-world-name"
            ref="newWorldName"
            v-model="worldSkeleton.name"
            type="text"
            name="new-world-name"
            required
            :placeholder="$t('common.title')"
            class="w-full -my-1 py-2 -mx-1 px-1 text-xl border-b-[1px] bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
            @input="handleNameChange"
          />

          <InputEditor v-model="worldSkeleton.description" disable-blocks />

          <div class="-mx-1 grid gap-3">
            <UiLabel for="new-world-state">
              {{ $t("ui.contentState.label") }}
            </UiLabel>

            <InputContentState id="new-world-state" v-model="worldSkeleton.state" />
          </div>
        </UiTabsContent>

        <UiTabsContent value="appearance" class="grid gap-6">
          <div class="-mx-1 grid gap-3">
            <UiLabel for="new-world-color">
              {{ $t("ui.colors.label") }}
            </UiLabel>

            <InputColor id="new-world-color" v-model="worldSkeleton.color" />
          </div>

          <div class="-mx-1 grid gap-3">
            <UiLabel for="new-world-banner">
              {{ $t("entity.world.banner.label") }}
            </UiLabel>

            <WorldInputBanner id="new-world-banner" v-model="banner" />
          </div>
        </UiTabsContent>
      </UiTabs>

      <div>
        <p v-if="hasSaveError" class="mt-4 text-sm text-destructive" data-testid="save-error">
          {{ $t("entity.world.editDialog.saveError") }}
        </p>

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
