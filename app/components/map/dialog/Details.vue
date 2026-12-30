<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import {
  MAP_NAME_MAX,
  MAPS_MAX,
  relationshipMapSchema,
  type RelationshipMap
} from "@@/models/RelationshipMaps"
import { isLimitReached } from "~/utils/errors/errorIssues"

const { open, worldId, map } = defineProps<{
  open: boolean
  worldId: number
  map?: RelationshipMap
}>()

const emit = defineEmits<{
  saved: [map: RelationshipMap]
  close: []
  closed: []
}>()

const id = useId()
const { t } = useI18n()
const { tellIfBanned } = useAccountBan()

const form = ref({ name: "", hidden: true })
const isSaving = ref(false)
const error = ref<string>()
watch(
  () => open,
  () => {
    form.value = { name: map?.name ?? "", hidden: map?.hidden ?? true }
    error.value = undefined
  },
  { immediate: true }
)
const canSave = computed(
  () => relationshipMapSchema.safeParse(form.value).success && !isSaving.value
)

function close() {
  if (!isSaving.value) emit("close")
}

async function submit() {
  if (!canSave.value) return
  isSaving.value = true
  error.value = undefined
  const { data, error: failure } = await tryCatch(
    map
      ? $fetch<RelationshipMap>(`/api/maps/${map.id}`, { method: "PATCH", body: form.value })
      : $fetch<RelationshipMap>("/api/maps/create", {
          method: "POST",
          body: { ...form.value, worldId }
        })
  )
  isSaving.value = false
  if (!failure) return emit("saved", data)
  if (tellIfBanned(failure)) return
  error.value = isLimitReached(failure)
    ? t("entity.map.tooMany", { max: MAPS_MAX })
    : t("entity.map.detailsError")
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
      :aria-describedby="undefined"
      @escape-key-down="close"
      @close-auto-focus="handleClosed"
    >
      <UiAlertDialogTitle>
        {{ $t(`entity.map.${map ? "details" : "new"}`) }}
      </UiAlertDialogTitle>

      <form class="grid grid-cols-1 gap-5" data-testid="map-form" @submit.prevent="submit">
        <div class="grid grid-cols-1 gap-2">
          <UiLabel :for="`${id}-name`">{{ $t("entity.map.name") }}</UiLabel>
          <UiInput
            :id="`${id}-name`"
            v-model="form.name"
            required
            autocomplete="off"
            :maxlength="MAP_NAME_MAX"
            data-testid="map-form-name"
          />
        </div>
        <div class="flex items-center gap-3">
          <UiSwitch :id="`${id}-hidden`" v-model="form.hidden" data-testid="map-form-hidden" />
          <UiLabel :for="`${id}-hidden`" class="leading-snug">{{
            $t("entity.map.hidden")
          }}</UiLabel>
        </div>

        <FieldError v-if="error" role="alert" data-testid="map-form-error">
          {{ error }}
        </FieldError>

        <footer class="flex justify-end gap-2">
          <UiButton
            type="button"
            size="sm"
            variant="outline"
            :disabled="isSaving"
            data-testid="map-form-cancel"
            @click="close"
          >
            {{ $t("ui.action.cancel") }}
          </UiButton>
          <UiButton size="sm" :disabled="!canSave" data-testid="map-form-save">
            <PhCircleNotch v-if="isSaving" size="18" class="animate-spin" />
            {{ map ? $t("ui.action.save") : $t("entity.map.create") }}
          </UiButton>
        </footer>
      </form>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
