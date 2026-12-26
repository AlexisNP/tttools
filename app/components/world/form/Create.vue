<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhCircleNotch } from "@phosphor-icons/vue"
import { WORLD_DESCRIPTION_MAX, WORLD_NAME_MAX, type World } from "@@/models/World"

const user = useSupabaseUser()
const { tellIfBanned } = useAccountBan()

const defaultWorld: World = {
  name: "",
  description: "",
  gmId: user.value?.sub,
  color: "white",
  state: "draft"
}
const worldSkeleton = ref<World>({ ...defaultWorld })

onMounted(() => {
  worldSkeleton.value = { ...defaultWorld }
})

const newWorldName = shallowRef<ComponentPublicInstance>()
useFocus(newWorldName, { initialValue: true })

const isLoading = ref<boolean>(false)
const saveErrorKey = ref<string | null>(null)

/**
 * === Form Validation ===
 */
const isDescriptionTooLong = computed(
  () => (worldSkeleton.value.description?.length ?? 0) > WORLD_DESCRIPTION_MAX
)

/** Whether the skeleton has a valid name, and a description that fits */
const validSkeleton = computed(() => worldSkeleton.value.name && !isDescriptionTooLong.value)

async function handleSubmit() {
  if (!user.value) return

  isLoading.value = true
  saveErrorKey.value = null

  const { error } = await tryCatch(
    $fetch("/api/worlds/create", { method: "POST", body: { ...worldSkeleton.value } })
  )

  if (error) {
    if (!tellIfBanned(error)) {
      saveErrorKey.value = `entity.world.createDialog.${isLimitReached(error) ? "full" : "saveError"}`
    }
    isLoading.value = false
    return
  }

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
      <div class="grid gap-4">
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

        <div class="-mx-1 grid gap-3">
          <UiLabel for="new-world-state">
            {{ $t("ui.contentState.label") }}
          </UiLabel>

          <InputContentState id="new-world-state" kind="world" v-model="worldSkeleton.state" />
        </div>

        <div class="-mx-1 grid gap-3">
          <UiLabel for="new-world-color">
            {{ $t("ui.colors.label") }}
          </UiLabel>

          <InputColor id="new-world-color" v-model="worldSkeleton.color" />
        </div>
      </div>

      <div>
        <FieldError v-if="saveErrorKey" class="mt-4" data-testid="save-error">
          {{ $t(saveErrorKey) }}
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
