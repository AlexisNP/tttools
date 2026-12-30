<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import {
  MAP_NAME_MAX,
  relationshipMapSchema,
  type RelationshipMap
} from "@@/models/RelationshipMaps"

const { open, map } = defineProps<{ open: boolean; map: RelationshipMap }>()

const emit = defineEmits<{
  saved: [map: Pick<RelationshipMap, "name" | "hidden">]
  close: []
  closed: []
}>()

const id = useId()
const { tellIfBanned } = useAccountBan()

const form = ref({ name: "", hidden: true })
const isSaving = ref(false)
const hasError = ref(false)
watch(
  () => open,
  () => {
    form.value = { name: map.name, hidden: map.hidden }
    hasError.value = false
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
  hasError.value = false
  const { data, error } = await tryCatch(
    $fetch<RelationshipMap>(`/api/maps/${map.id}`, { method: "PATCH", body: form.value })
  )
  isSaving.value = false
  if (!error) return emit("saved", { name: data.name, hidden: data.hidden })
  hasError.value = !tellIfBanned(error)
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
      <UiAlertDialogTitle>{{ $t("entity.map.details") }}</UiAlertDialogTitle>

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

        <FieldError v-if="hasError" role="alert" data-testid="map-form-error">
          {{ $t("entity.map.detailsError") }}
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
            {{ $t("ui.action.save") }}
          </UiButton>
        </footer>
      </form>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
