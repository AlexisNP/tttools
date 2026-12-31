<script lang="ts" setup>
import type { RelationshipMap } from "@@/models/RelationshipMaps"

const { worldId } = defineProps<{ worldId: number }>()

const { data, status, error } = useLazyFetch<{ data: RelationshipMap[] }>("/api/maps/query", {
  key: `world-maps-${worldId}`,
  query: { worldId }
})

const isCreating = ref(false)
const hasOpenedForm = useOpenedOnce(isCreating)
const section = useTemplateRef<HTMLElement>("section")

async function handleCreated({ id }: RelationshipMap) {
  isCreating.value = false
  await navigateTo(`/my/maps/${id}`)
}
function focusNew() {
  section.value?.querySelector<HTMLElement>('[data-testid="map-new"] button')?.focus()
}
</script>

<template>
  <section ref="section" data-testid="world-maps">
    <Spacing size="lg">
      <Heading level="h2">{{ $t("entity.map.namePlural") }}</Heading>

      <ul class="grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">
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
        <li v-if="data">
          <CardAdd
            :label="$t('entity.map.new')"
            data-testid="map-new"
            @on-click="isCreating = true"
          />
        </li>
      </ul>
    </Spacing>

    <LazyMapDialogDetails
      v-if="hasOpenedForm"
      :open="isCreating"
      :world-id
      @saved="handleCreated"
      @close="isCreating = false"
      @closed="focusNew"
    />
  </section>
</template>
