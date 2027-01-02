<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import type { RelationshipMap } from "@@/models/RelationshipMaps"

const { worldId } = defineProps<{ worldId: number }>()

const { data, status, error } = useLazyFetch<{ data: RelationshipMap[] }>("/api/maps/query", {
  key: `world-maps-${worldId}`,
  query: { worldId }
})

const isCreating = ref(false)
const hasOpenedForm = useOpenedOnce(isCreating)
const section = useTemplateRef<ComponentPublicInstance>("section")

async function handleCreated({ id }: RelationshipMap) {
  isCreating.value = false
  await navigateTo(`/my/maps/${id}`)
}
function focusNew() {
  section.value?.$el.querySelector('[data-testid="map-new"]')?.focus()
}
</script>

<template>
  <ListSection ref="section" :title="$t('entity.map.namePlural')" data-testid="world-maps">
    <template v-if="data?.data.length" #action>
      <ListAddButton
        :label="$t('entity.map.new')"
        data-testid="map-new"
        @click="isCreating = true"
      />
    </template>

    <CardEmpty v-if="data && !data.data.length" class="max-w-xl">
      <p>{{ $t("entity.map.noneInWorld") }}</p>
      <ListAddButton
        :label="$t('entity.map.new')"
        data-testid="map-new"
        @click="isCreating = true"
      />
    </CardEmpty>
    <ul v-else class="grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">
      <li v-if="status === 'pending' && !data">
        <LazyCardLoading />
      </li>
      <li v-else-if="error">
        <LazyCardError>
          <template #title>{{ $t("error.default.title") }}</template>
          <template #content>{{ $t("entity.map.listError") }}</template>
        </LazyCardError>
      </li>
      <li v-for="map in data?.data" :key="map.id">
        <MapPreviewCard :map />
      </li>
    </ul>

    <LazyMapDialogDetails
      v-if="hasOpenedForm"
      :open="isCreating"
      :world-id
      @saved="handleCreated"
      @close="isCreating = false"
      @closed="focusNew"
    />
  </ListSection>
</template>
